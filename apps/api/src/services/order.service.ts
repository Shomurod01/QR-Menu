import type { Prisma } from '@prisma/client';
import {
  ACTIVE_ORDER_STATUSES,
  STATUS_TIMESTAMP,
  canTransition,
  type OrderDto,
  type OrderItemInput,
  type OrderStatus,
  type Paginated,
  type PlaceOrderInput,
} from '@qr-menu/shared';
import { addDays, parseLocalDate } from '../lib/dates.js';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { hub } from '../realtime/hub.js';
import { assertCanServeTable, type Actor } from './access.js';
import { orderInclude, toOrderDto, type OrderWithRelations } from './serializers.js';
import { getSettings } from './settings.service.js';

/**
 * Validates requested items against the live menu and snapshots name and price.
 * The order's target time is the longest standard time among its categories.
 */
export async function buildOrderLines(items: OrderItemInput[]) {
  const ids = [...new Set(items.map((i) => i.menuItemId))];
  const menuItems = await prisma.menuItem.findMany({
    where: { id: { in: ids } },
    include: { category: true },
  });
  const byId = new Map(menuItems.map((m) => [m.id, m]));

  const unavailable = ids.filter((id) => {
    const m = byId.get(id);
    return !m || !m.active || !m.available || !m.category.active;
  });
  if (unavailable.length > 0) {
    throw conflict('ITEM_UNAVAILABLE', 'Some items are sold out', { menuItemIds: unavailable });
  }

  const lines = items.map((i) => {
    const m = byId.get(i.menuItemId)!;
    return {
      menuItemId: m.id,
      name: m.name as Prisma.InputJsonValue,
      unitPrice: m.price,
      quantity: i.quantity,
      note: i.note?.trim() || null,
    };
  });
  const targetMinutes = Math.max(
    ...items.map((i) => byId.get(i.menuItemId)!.category.targetMinutes),
  );
  return { lines, targetMinutes };
}

async function toDto(order: OrderWithRelations): Promise<OrderDto> {
  const { latePercent } = await getSettings();
  return toOrderDto(order, latePercent);
}

function emitOrder(
  order: { id: string; sessionId: string | null; tableId: string | null; status: OrderStatus },
  waiterId: string | null,
) {
  hub.orderChanged({
    orderId: order.id,
    sessionId: order.sessionId,
    tableId: order.tableId,
    status: order.status,
    waiterId,
  });
}

/**
 * Places a new round of items for a table session.
 * - guest orders start as NEW and wait for the waiter, unless the waiter opened the table
 *   (WAITER_OPENS_TABLE mode), in which case they go straight to the kitchen;
 * - waiter-entered orders are accepted immediately.
 */
export async function placeOrder(sessionId: string, input: PlaceOrderInput, actor: Actor | null) {
  const session = await prisma.tableSession.findUnique({
    where: { id: sessionId },
    include: { table: true, guests: true },
  });
  if (!session || session.status === 'CLOSED') throw notFound('SESSION_CLOSED');
  if (actor) assertCanServeTable(actor, session.table);

  if (input.guestId && !session.guests.some((g) => g.id === input.guestId)) {
    throw notFound('GUEST_NOT_FOUND');
  }

  const settings = await getSettings();
  const { lines, targetMinutes } = await buildOrderLines(input.items);
  const autoAccept = actor !== null || settings.orderGuardMode === 'WAITER_OPENS_TABLE';
  const now = new Date();

  const order = await prisma.$transaction(async (tx) => {
    const created = await tx.order.create({
      data: {
        sessionId,
        tableId: session.tableId,
        waiterId: session.table.waiterId,
        source: actor ? 'WAITER' : 'GUEST',
        status: autoAccept ? 'ACCEPTED' : 'NEW',
        acceptedAt: autoAccept ? now : null,
        note: input.note?.trim() || null,
        targetMinutes,
        items: { create: lines },
      },
      include: { items: true },
    });
    if (input.guestId) {
      await tx.orderItemGuest.createMany({
        data: created.items.map((i) => ({ orderItemId: i.id, guestId: input.guestId! })),
      });
    }
    // A new round after "request bill" re-opens the table.
    if (session.status === 'BILL_REQUESTED') {
      await tx.tableSession.update({ where: { id: sessionId }, data: { status: 'OPEN' } });
    }
    return tx.order.findUniqueOrThrow({ where: { id: created.id }, include: orderInclude });
  });

  emitOrder(order, session.table.waiterId);
  hub.alert(
    {
      kind: 'NEW_ORDER',
      tableId: session.tableId,
      tableNumber: session.table.number,
      orderId: order.id,
      orderNumber: order.number,
    },
    { admins: true, kitchen: autoAccept, waiterId: actor ? undefined : session.table.waiterId },
  );
  return toDto(order);
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  actor: Actor,
  reason?: string,
): Promise<OrderDto> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { table: true } });
  if (!order) throw notFound('ORDER_NOT_FOUND');
  if (order.status === status) return toDto(await loadOrder(orderId));

  if (status === 'PAID')
    throw badRequest('USE_CLOSE_BILL', 'Orders are paid by closing the table bill');
  if (!canTransition(order.status, status, actor.role)) {
    throw forbidden('INVALID_STATUS_TRANSITION');
  }
  if (actor.role === 'WAITER' && order.table) assertCanServeTable(actor, order.table);
  if (status === 'CANCELLED' && !reason) throw badRequest('CANCEL_REASON_REQUIRED');

  const now = new Date();
  const data: Prisma.OrderUpdateInput = { status, [STATUS_TIMESTAMP[status]]: now };
  // Skipping a step (e.g. drinks: ACCEPTED → READY) still records the intermediate timestamps.
  if (['PREPARING', 'READY', 'DELIVERED'].includes(status) && !order.acceptedAt)
    data.acceptedAt = now;
  if (status === 'CANCELLED') data.cancelReason = reason ?? null;

  const updated = await prisma.order.update({
    where: { id: orderId },
    data,
    include: orderInclude,
  });
  const waiterId = order.table?.waiterId ?? null;
  emitOrder(updated, waiterId);

  if (status === 'ACCEPTED') {
    hub.alert(
      {
        kind: 'NEW_ORDER',
        tableId: order.tableId,
        tableNumber: order.table?.number ?? null,
        orderId,
        orderNumber: order.number,
      },
      { kitchen: true },
    );
  }
  if (status === 'READY') {
    hub.alert(
      {
        kind: 'ORDER_READY',
        tableId: order.tableId,
        tableNumber: order.table?.number ?? null,
        orderId,
        orderNumber: order.number,
      },
      { waiterId, admins: false },
    );
  }
  return toDto(updated);
}

async function loadOrder(orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!order) throw notFound('ORDER_NOT_FOUND');
  return order;
}

const EDITABLE: OrderStatus[] = ['NEW', 'ACCEPTED'];

async function loadEditableItem(itemId: string, actor: Actor) {
  const item = await prisma.orderItem.findUnique({
    where: { id: itemId },
    include: { order: { include: { table: true } } },
  });
  if (!item) throw notFound('ORDER_ITEM_NOT_FOUND');
  if (item.order.table) assertCanServeTable(actor, item.order.table);
  return item;
}

/** Waiters can correct quantities/notes until the kitchen starts cooking. */
export async function updateOrderItem(
  itemId: string,
  patch: { quantity?: number; note?: string },
  actor: Actor,
) {
  const item = await loadEditableItem(itemId, actor);
  if (!EDITABLE.includes(item.order.status) && actor.role !== 'ADMIN')
    throw conflict('ORDER_LOCKED');
  await prisma.orderItem.update({
    where: { id: itemId },
    data: {
      quantity: patch.quantity,
      note: patch.note === undefined ? undefined : patch.note || null,
    },
  });
  emitOrder(item.order, item.order.table?.waiterId ?? null);
  return toDto(await loadOrder(item.orderId));
}

/** Cancels a single line (with a reason). If nothing is left, the whole order is cancelled. */
export async function cancelOrderItem(itemId: string, reason: string, actor: Actor) {
  const item = await loadEditableItem(itemId, actor);
  if (!EDITABLE.includes(item.order.status) && actor.role !== 'ADMIN')
    throw conflict('ORDER_LOCKED');

  await prisma.orderItem.update({
    where: { id: itemId },
    data: { cancelled: true, cancelReason: reason },
  });
  const remaining = await prisma.orderItem.count({
    where: { orderId: item.orderId, cancelled: false },
  });
  if (remaining === 0 && item.order.status !== 'CANCELLED') {
    await prisma.order.update({
      where: { id: item.orderId },
      data: { status: 'CANCELLED', cancelledAt: new Date(), cancelReason: reason },
    });
  }
  const order = await loadOrder(item.orderId);
  emitOrder(order, item.order.table?.waiterId ?? null);
  return toDto(order);
}

/** Kitchen display: everything accepted but not yet delivered, oldest first. */
export async function listKitchenOrders(): Promise<OrderDto[]> {
  const { latePercent } = await getSettings();
  const horizon = new Date(Date.now() + 90 * 60_000); // pre-orders appear 90 min before arrival
  const orders = await prisma.order.findMany({
    where: {
      status: { in: ['ACCEPTED', 'PREPARING', 'READY'] },
      OR: [{ scheduledFor: null }, { scheduledFor: { lte: horizon } }],
    },
    include: orderInclude,
    orderBy: { createdAt: 'asc' },
  });
  return orders.map((o) => toOrderDto(o, latePercent));
}

/** Waiter app: active orders on the waiter's tables (or all, for admins). */
export async function listActiveOrders(actor: Actor): Promise<OrderDto[]> {
  const { latePercent } = await getSettings();
  const orders = await prisma.order.findMany({
    where: {
      status: { in: [...ACTIVE_ORDER_STATUSES] },
      sessionId: { not: null },
      ...(actor.role === 'WAITER'
        ? { table: { OR: [{ waiterId: actor.id }, { waiterId: null }] } }
        : {}),
    },
    include: orderInclude,
    orderBy: { createdAt: 'asc' },
  });
  return orders.map((o) => toOrderDto(o, latePercent));
}

/** Admin order history with filters. */
export async function listOrders(q: {
  status?: OrderStatus;
  tableId?: string;
  date?: string;
  page: number;
  pageSize: number;
}): Promise<Paginated<OrderDto>> {
  const { latePercent } = await getSettings();
  const where: Prisma.OrderWhereInput = {
    status: q.status,
    tableId: q.tableId,
  };
  if (q.date) {
    const from = parseLocalDate(q.date);
    where.createdAt = { gte: from, lt: addDays(from, 1) };
  }
  const [total, orders] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.pageSize,
      take: q.pageSize,
    }),
  ]);
  return {
    items: orders.map((o) => toOrderDto(o, latePercent)),
    total,
    page: q.page,
    pageSize: q.pageSize,
  };
}
