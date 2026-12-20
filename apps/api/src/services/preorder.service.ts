import type { Prisma } from '@prisma/client';
import type { CreatePreOrderInput, PreOrderDto, PreOrderStatus } from '@qr-menu/shared';
import { addDays, parseLocalDate } from '../lib/dates.js';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { shortCode } from '../lib/random.js';
import { hub } from '../realtime/hub.js';
import { buildOrderLines } from './order.service.js';
import { orderInclude, tableRefInclude, toOrderDto, toTableRef } from './serializers.js';
import { getSettings } from './settings.service.js';

const preOrderInclude = {
  table: { include: tableRefInclude },
  order: { include: orderInclude },
} satisfies Prisma.PreOrderInclude;

type PreOrderWithRelations = Prisma.PreOrderGetPayload<{ include: typeof preOrderInclude }>;

/** How far around the arrival time a pre-order is linked to a newly opened table session. */
const ATTACH_WINDOW_MS = 3 * 60 * 60_000;

function toDto(p: PreOrderWithRelations, lateMinutes: number): PreOrderDto {
  return {
    id: p.id,
    code: p.code,
    customerName: p.customerName,
    phone: p.phone,
    partySize: p.partySize,
    arrivalAt: p.arrivalAt.toISOString(),
    status: p.status,
    note: p.note,
    createdAt: p.createdAt.toISOString(),
    table: p.table ? toTableRef(p.table) : null,
    order: toOrderDto(p.order, lateMinutes),
  };
}

/** Section 5.4: a guest orders from home and tells us when they arrive. */
export async function createPreOrder(input: CreatePreOrderInput): Promise<PreOrderDto> {
  const arrivalAt = new Date(input.arrivalAt);
  if (arrivalAt.getTime() < Date.now() + 15 * 60_000) {
    throw badRequest('ARRIVAL_TOO_SOON', 'Arrival time must be at least 15 minutes from now');
  }
  if (arrivalAt.getTime() > Date.now() + 30 * 24 * 60 * 60_000) {
    throw badRequest('ARRIVAL_TOO_FAR');
  }
  // Takeaway: no table, no party.
  const tableId = input.takeaway ? undefined : input.tableId;
  if (tableId) {
    const table = await prisma.table.findUnique({ where: { id: tableId } });
    if (!table || !table.active) throw notFound('TABLE_NOT_FOUND');
  }

  const { lines, targetMinutes } = await buildOrderLines(input.items);
  const created = await prisma.preOrder.create({
    data: {
      code: shortCode(6),
      customerName: input.customerName,
      phone: input.phone,
      partySize: input.takeaway ? 1 : input.partySize,
      arrivalAt,
      note: input.note?.trim() || null,
      table: tableId ? { connect: { id: tableId } } : undefined,
      order: {
        create: {
          source: 'PREORDER',
          takeaway: input.takeaway,
          status: 'NEW',
          scheduledFor: arrivalAt,
          table: tableId ? { connect: { id: tableId } } : undefined,
          note: input.note?.trim() || null,
          targetMinutes,
          items: { create: lines },
        },
      },
    },
    include: preOrderInclude,
  });

  hub.preOrderChanged(created.id);
  hub.alert(
    { kind: 'PREORDER', tableId: created.tableId, tableNumber: created.table?.number ?? null },
    { admins: true },
  );
  const { lateMinutes } = await getSettings();
  return toDto(created, lateMinutes);
}

export async function getPreOrderByCode(code: string): Promise<PreOrderDto> {
  const p = await prisma.preOrder.findUnique({
    where: { code: code.toUpperCase() },
    include: preOrderInclude,
  });
  if (!p) throw notFound('PREORDER_NOT_FOUND');
  const { lateMinutes } = await getSettings();
  return toDto(p, lateMinutes);
}

export async function listPreOrders(date?: string): Promise<PreOrderDto[]> {
  const from = parseLocalDate(date);
  const p = await prisma.preOrder.findMany({
    where: { arrivalAt: { gte: from, lt: addDays(from, date ? 1 : 30) } },
    include: preOrderInclude,
    orderBy: { arrivalAt: 'asc' },
  });
  const { lateMinutes } = await getSettings();
  return p.map((x) => toDto(x, lateMinutes));
}

/**
 * Admin confirms (kitchen will start cooking ahead of arrival), cancels, or re-assigns a table.
 */
export async function updatePreOrder(
  id: string,
  patch: { status?: PreOrderStatus; tableId?: string | null; reason?: string },
): Promise<PreOrderDto> {
  const p = await prisma.preOrder.findUnique({ where: { id }, include: { order: true } });
  if (!p) throw notFound('PREORDER_NOT_FOUND');
  if (p.status === 'SEATED' || p.status === 'CANCELLED') throw conflict('PREORDER_FINISHED');

  // Takeaway is picked up at the counter: no table to choose.
  if (p.order.takeaway && patch.tableId) throw badRequest('TAKEAWAY_HAS_NO_TABLE');

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    if (patch.tableId !== undefined && !p.order.takeaway) {
      await tx.preOrder.update({ where: { id }, data: { tableId: patch.tableId } });
      await tx.order.update({ where: { id: p.orderId }, data: { tableId: patch.tableId } });
    }
    if (patch.status === 'CONFIRMED') {
      await tx.preOrder.update({ where: { id }, data: { status: 'CONFIRMED' } });
      if (p.order.status === 'NEW') {
        await tx.order.update({
          where: { id: p.orderId },
          data: { status: 'ACCEPTED', acceptedAt: now },
        });
      }
    } else if (patch.status === 'CANCELLED') {
      await tx.preOrder.update({ where: { id }, data: { status: 'CANCELLED' } });
      await tx.order.update({
        where: { id: p.orderId },
        data: {
          status: 'CANCELLED',
          cancelledAt: now,
          cancelReason: patch.reason || null,
        },
      });
    } else if (patch.status === 'SEATED' && p.order.takeaway) {
      // Takeaway handed over: the pre-order is done and its order delivered.
      await tx.preOrder.update({ where: { id }, data: { status: 'SEATED' } });
      if (!['DELIVERED', 'PAID', 'CANCELLED'].includes(p.order.status)) {
        await tx.order.update({
          where: { id: p.orderId },
          data: { status: 'DELIVERED', deliveredAt: now },
        });
      }
    } else if (patch.status === 'SEATED') {
      throw badRequest('SEATED_IS_AUTOMATIC', 'Pre-orders are seated when the table session opens');
    }
  });

  hub.preOrderChanged(id);
  hub.orderChanged({
    orderId: p.orderId,
    sessionId: p.order.sessionId,
    tableId: p.order.tableId,
    status: p.order.status,
    waiterId: null,
  });
  const full = await prisma.preOrder.findUniqueOrThrow({ where: { id }, include: preOrderInclude });
  const { lateMinutes } = await getSettings();
  return toDto(full, lateMinutes);
}

async function seat(preOrderId: string, orderId: string, sessionId: string, tableId: string) {
  await prisma.$transaction([
    prisma.preOrder.update({ where: { id: preOrderId }, data: { status: 'SEATED', tableId } }),
    prisma.order.update({ where: { id: orderId }, data: { sessionId, tableId } }),
  ]);
  hub.preOrderChanged(preOrderId);
}

/** When a table session opens, pre-orders booked for that table around now are linked to it. */
export async function attachPreOrdersToSession(sessionId: string, tableId: string): Promise<void> {
  const now = Date.now();
  const due = await prisma.preOrder.findMany({
    where: {
      tableId,
      status: { in: ['PENDING', 'CONFIRMED'] },
      arrivalAt: { gte: new Date(now - ATTACH_WINDOW_MS), lte: new Date(now + ATTACH_WINDOW_MS) },
    },
  });
  for (const p of due) await seat(p.id, p.orderId, sessionId, tableId);
}

/** A guest who pre-ordered without choosing a table links it by code after scanning the QR. */
export async function linkPreOrderByCode(code: string, sessionId: string, tableId: string) {
  const p = await prisma.preOrder.findUnique({ where: { code: code.toUpperCase() } });
  if (!p) throw notFound('PREORDER_NOT_FOUND');
  if (p.status === 'CANCELLED') throw conflict('PREORDER_CANCELLED');
  const order = await prisma.order.findUnique({ where: { id: p.orderId } });
  if (order?.takeaway) throw badRequest('TAKEAWAY_HAS_NO_TABLE');
  if (p.status === 'SEATED') return;
  await seat(p.id, p.orderId, sessionId, tableId);
}
