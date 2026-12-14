import { Prisma } from '@prisma/client';
import {
  calcServiceCharge,
  splitBill,
  type CloseSessionInput,
  type JoinTableResponse,
  type ServiceCallType,
  type SessionDetailDto,
  type SessionDto,
} from '@qr-menu/shared';
import { conflict, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { randomToken } from '../lib/random.js';
import { hub } from '../realtime/hub.js';
import { assertCanServeTable, type Actor } from './access.js';
import { attachPreOrdersToSession } from './preorder.service.js';
import {
  orderInclude,
  tableRefInclude,
  toCallDto,
  toGuestDto,
  toOrderDto,
  toTableRef,
} from './serializers.js';
import { getSettings } from './settings.service.js';

export const sessionInclude = {
  table: { include: tableRefInclude },
  waiter: { select: { id: true, name: true } },
  orders: { include: orderInclude, orderBy: { createdAt: 'asc' } },
  guests: { orderBy: { position: 'asc' } },
  calls: {
    where: { resolvedAt: null },
    include: { table: { include: tableRefInclude } },
    orderBy: { createdAt: 'asc' },
  },
  payments: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.TableSessionInclude;

type SessionWithRelations = Prisma.TableSessionGetPayload<{ include: typeof sessionInclude }>;

const ACTIVE_SESSION: Prisma.TableSessionWhereInput = {
  status: { in: ['OPEN', 'BILL_REQUESTED'] },
};

export function toSessionDto(s: SessionWithRelations, latePercent: number): SessionDto {
  const orders = s.orders.map((o) => toOrderDto(o, latePercent));
  const subtotal = orders.reduce((sum, o) => sum + o.total, 0);
  const pct = Number(s.serviceChargePercent);
  const serviceCharge = calcServiceCharge(subtotal, pct);
  return {
    id: s.id,
    status: s.status,
    openedAt: s.openedAt.toISOString(),
    closedAt: s.closedAt?.toISOString() ?? null,
    table: toTableRef(s.table),
    waiter: s.waiter,
    orders,
    guests: s.guests.map(toGuestDto),
    calls: s.calls.map(toCallDto),
    subtotal,
    serviceChargePercent: pct,
    serviceCharge,
    total: subtotal + serviceCharge,
  };
}

export function toSessionDetailDto(s: SessionWithRelations, latePercent: number): SessionDetailDto {
  const base = toSessionDto(s, latePercent);
  const lines = base.orders
    .filter((o) => o.status !== 'CANCELLED')
    .flatMap((o) =>
      o.items
        .filter((i) => !i.cancelled)
        .map((i) => ({
          id: i.id,
          name: i.name.uz,
          unitPrice: i.unitPrice,
          quantity: i.quantity,
          guestIds: i.guestIds,
        })),
    );
  return {
    ...base,
    bill: splitBill({
      guests: base.guests,
      lines,
      serviceChargePercent: base.serviceChargePercent,
    }),
    payments: s.payments.map((p) => ({
      id: p.id,
      method: p.method,
      amount: p.amount,
      guestId: p.guestId,
    })),
  };
}

async function loadSession(
  where: Prisma.TableSessionWhereUniqueInput,
): Promise<SessionWithRelations> {
  const s = await prisma.tableSession.findUnique({ where, include: sessionInclude });
  if (!s) throw notFound('SESSION_NOT_FOUND');
  return s;
}

export async function getSessionDto(sessionId: string): Promise<SessionDto> {
  const { latePercent } = await getSettings();
  return toSessionDto(await loadSession({ id: sessionId }), latePercent);
}

export async function getSessionDetail(sessionId: string, actor: Actor): Promise<SessionDetailDto> {
  const s = await loadSession({ id: sessionId });
  assertCanServeTable(actor, s.table);
  const { latePercent } = await getSettings();
  return toSessionDetailDto(s, latePercent);
}

/** Resolves the guest token sent by phones at the table. Closed sessions are rejected. */
export async function getSessionByToken(token: string) {
  const s = await prisma.tableSession.findUnique({
    where: { guestToken: token },
    include: { table: true },
  });
  if (!s || s.status === 'CLOSED') throw notFound('SESSION_CLOSED');
  return s;
}

export async function findActiveSession(tableId: string) {
  return prisma.tableSession.findFirst({ where: { tableId, ...ACTIVE_SESSION } });
}

/** Opens a session for a table, or returns the one already running. */
export async function openSession(tableId: string, actor: Actor | null) {
  const table = await prisma.table.findUnique({ where: { id: tableId } });
  if (!table || !table.active) throw notFound('TABLE_NOT_FOUND');
  if (actor) assertCanServeTable(actor, table);

  const existing = await findActiveSession(tableId);
  if (existing) return existing;

  const settings = await getSettings();
  let session;
  try {
    session = await prisma.tableSession.create({
      data: {
        tableId,
        guestToken: randomToken(),
        serviceChargePercent: settings.serviceChargePercent,
        openedById: actor?.id ?? null,
        waiterId: table.waiterId,
      },
    });
  } catch (err) {
    // Two phones scanned at the same moment: the partial unique index
    // "TableSession_one_active_per_table" rejected the second insert. Join the winner.
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      const winner = await findActiveSession(tableId);
      if (winner) return winner;
    }
    throw err;
  }
  await attachPreOrdersToSession(session.id, tableId);
  hub.sessionChanged({ sessionId: session.id, tableId, waiterId: table.waiterId });
  return session;
}

/**
 * Called when a guest scans the table's QR code. Everyone at the table joins the same session,
 * so each phone can add to the shared order.
 */
export async function joinTable(code: string): Promise<JoinTableResponse> {
  const table = await prisma.table.findUnique({ where: { code } });
  if (!table || !table.active) throw notFound('TABLE_NOT_FOUND');

  const settings = await getSettings();
  let session = await findActiveSession(table.id);
  if (!session) {
    if (settings.orderGuardMode === 'WAITER_OPENS_TABLE') throw conflict('TABLE_NOT_OPEN');
    session = await openSession(table.id, null);
  }
  return { sessionToken: session.guestToken, session: await getSessionDto(session.id) };
}

export async function addGuest(sessionId: string, actor: Actor, label?: string) {
  const s = await loadSession({ id: sessionId });
  assertCanServeTable(actor, s.table);
  if (s.status === 'CLOSED') throw conflict('SESSION_CLOSED');
  const position = (s.guests.at(-1)?.position ?? 0) + 1;
  const guest = await prisma.sessionGuest.create({
    data: { sessionId, position, label: label ?? `Mehmon ${position}` },
  });
  hub.sessionChanged({ sessionId, tableId: s.tableId, waiterId: s.table.waiterId });
  return toGuestDto(guest);
}

export async function removeGuest(sessionId: string, guestId: string, actor: Actor) {
  const s = await loadSession({ id: sessionId });
  assertCanServeTable(actor, s.table);
  if (s.status === 'CLOSED') throw conflict('SESSION_CLOSED');
  const { count } = await prisma.sessionGuest.deleteMany({ where: { id: guestId, sessionId } });
  if (count === 0) throw notFound('GUEST_NOT_FOUND');
  hub.sessionChanged({ sessionId, tableId: s.tableId, waiterId: s.table.waiterId });
}

/** Assigns an item to one guest, or shares it equally between several guests. */
export async function assignItem(orderItemId: string, guestIds: string[], actor: Actor) {
  const item = await prisma.orderItem.findUnique({
    where: { id: orderItemId },
    include: { order: { include: { session: { include: { table: true, guests: true } } } } },
  });
  const session = item?.order.session;
  if (!item || !session) throw notFound('ORDER_ITEM_NOT_FOUND');
  assertCanServeTable(actor, session.table);
  if (session.status === 'CLOSED') throw conflict('SESSION_CLOSED');

  const valid = new Set(session.guests.map((g) => g.id));
  const unique = [...new Set(guestIds)];
  if (unique.some((id) => !valid.has(id))) throw notFound('GUEST_NOT_FOUND');

  await prisma.$transaction([
    prisma.orderItemGuest.deleteMany({ where: { orderItemId } }),
    prisma.orderItemGuest.createMany({ data: unique.map((guestId) => ({ orderItemId, guestId })) }),
  ]);
  hub.sessionChanged({
    sessionId: session.id,
    tableId: session.tableId,
    waiterId: session.table.waiterId,
  });
}

/** "Call waiter" / "Request bill" buttons on the guest menu. Repeated taps are de-duplicated. */
export async function createServiceCall(sessionId: string, type: ServiceCallType) {
  const s = await prisma.tableSession.findUnique({
    where: { id: sessionId },
    include: { table: true },
  });
  if (!s || s.status === 'CLOSED') throw notFound('SESSION_CLOSED');

  const existing = await prisma.serviceCall.findFirst({
    where: { sessionId, type, resolvedAt: null },
  });
  const call =
    existing ??
    (await prisma.serviceCall.create({ data: { sessionId, tableId: s.tableId, type } }));

  if (type === 'BILL' && s.status === 'OPEN') {
    await prisma.tableSession.update({
      where: { id: sessionId },
      data: { status: 'BILL_REQUESTED' },
    });
  }
  if (!existing) {
    hub.alert(
      { kind: 'CALL', callType: type, tableId: s.tableId, tableNumber: s.table.number },
      { admins: true, waiterId: s.table.waiterId },
    );
  }
  hub.callChanged({ callId: call.id, tableId: s.tableId, sessionId, waiterId: s.table.waiterId });
  return { id: call.id, type: call.type, createdAt: call.createdAt.toISOString() };
}

export async function resolveServiceCall(callId: string, actor: Actor) {
  const call = await prisma.serviceCall.findUnique({
    where: { id: callId },
    include: { table: true },
  });
  if (!call) throw notFound('CALL_NOT_FOUND');
  assertCanServeTable(actor, call.table);
  if (!call.resolvedAt) {
    await prisma.serviceCall.update({
      where: { id: callId },
      data: { resolvedAt: new Date(), resolvedById: actor.id },
    });
  }
  hub.callChanged({
    callId,
    tableId: call.tableId,
    sessionId: call.sessionId,
    waiterId: call.table.waiterId,
  });
}

/**
 * "Table is free": records payments, marks delivered orders as paid and frees the table.
 * Orders still in progress must be delivered or cancelled first. Payments are optional: the
 * one-tap "table is free" button sends none (revenue still comes from the session total). Admins and the table's waiter get a TABLE_FREED alert.
 */
export async function closeSession(sessionId: string, input: CloseSessionInput, actor: Actor) {
  const s = await loadSession({ id: sessionId });
  assertCanServeTable(actor, s.table);
  if (s.status === 'CLOSED') throw conflict('SESSION_CLOSED');

  const active = s.orders.filter((o) =>
    ['NEW', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.status),
  );
  if (active.length > 0) {
    throw conflict('ACTIVE_ORDERS', 'Deliver or cancel all orders before closing the bill', {
      orderIds: active.map((o) => o.id),
    });
  }

  const { latePercent } = await getSettings();
  const dto = toSessionDto(s, latePercent);
  // No payments listed = "table is free" button: the bill counts as settled without a method.
  const paid = input.payments.reduce((sum, p) => sum + p.amount, 0);
  if (input.payments.length > 0 && paid < dto.total) {
    throw conflict('UNDERPAID', 'Payments do not cover the bill', { total: dto.total, paid });
  }
  const guestIds = new Set(s.guests.map((g) => g.id));
  if (input.payments.some((p) => p.guestId && !guestIds.has(p.guestId))) {
    throw notFound('GUEST_NOT_FOUND');
  }

  const now = new Date();
  await prisma.$transaction([
    prisma.payment.createMany({
      data: input.payments.map((p) => ({
        sessionId,
        method: p.method,
        amount: p.amount,
        guestId: p.guestId ?? null,
      })),
    }),
    prisma.order.updateMany({
      where: { sessionId, status: 'DELIVERED' },
      data: { status: 'PAID', paidAt: now },
    }),
    prisma.serviceCall.updateMany({
      where: { sessionId, resolvedAt: null },
      data: { resolvedAt: now, resolvedById: actor.id },
    }),
    prisma.tableSession.update({
      where: { id: sessionId },
      data: {
        status: 'CLOSED',
        closedAt: now,
        closedById: actor.id,
        subtotal: dto.subtotal,
        serviceCharge: dto.serviceCharge,
        total: dto.total,
      },
    }),
  ]);
  hub.sessionChanged({ sessionId, tableId: s.tableId, waiterId: s.table.waiterId });
  hub.alert(
    { kind: 'TABLE_FREED', tableId: s.tableId, tableNumber: s.table.number },
    {
      admins: true,
      // The waiter who pressed the button already knows; tell the table's waiter otherwise.
      waiterId: s.table.waiterId && s.table.waiterId !== actor.id ? s.table.waiterId : undefined,
    },
  );
  return getSessionDetail(sessionId, actor);
}
