import type { Prisma } from '@prisma/client';
import {
  DELAY_LEVELS,
  calcServiceCharge,
  delayLevel,
  minutesBetween,
  type DelayLevel,
  type FloorTableDto,
  type OrderStatus,
  type ServiceCallType,
  type SessionStatus,
  type TableStatus,
} from '@qr-menu/shared';
import { prisma } from '../lib/prisma.js';
import { orderClockStart, orderTotal } from './serializers.js';
import { getSettings } from './settings.service.js';

const UNDELIVERED: OrderStatus[] = ['NEW', 'ACCEPTED', 'PREPARING', 'READY'];

/** Derives the colour-coded table status shown to waiters and admins (sections 4 and 6). */
export function deriveTableStatus(input: {
  sessionStatus: SessionStatus | null;
  orderStatuses: OrderStatus[];
  openCalls: ServiceCallType[];
}): TableStatus {
  if (!input.sessionStatus || input.sessionStatus === 'CLOSED') return 'FREE';
  if (input.sessionStatus === 'BILL_REQUESTED' || input.openCalls.includes('BILL'))
    return 'BILL_REQUESTED';
  if (input.orderStatuses.includes('READY')) return 'FOOD_READY';
  if (input.orderStatuses.includes('NEW')) return 'WAITING_ORDER';
  if (input.orderStatuses.some((s) => s === 'ACCEPTED' || s === 'PREPARING')) return 'IN_PROGRESS';
  return 'OCCUPIED';
}

const worst = (levels: DelayLevel[]): DelayLevel | null =>
  levels.length === 0
    ? null
    : levels.reduce((a, b) => (DELAY_LEVELS.indexOf(b) > DELAY_LEVELS.indexOf(a) ? b : a));

const floorInclude = {
  zone: true,
  waiter: { select: { id: true, name: true } },
  sessions: {
    where: { status: { in: ['OPEN', 'BILL_REQUESTED'] } },
    include: {
      orders: { include: { items: true } },
      calls: { where: { resolvedAt: null } },
    },
    take: 1,
  },
} satisfies Prisma.TableInclude;

export async function getFloor(filter: { waiterId?: string } = {}): Promise<FloorTableDto[]> {
  const { latePercent } = await getSettings();
  const now = Date.now();
  const tables = await prisma.table.findMany({
    where: {
      active: true,
      ...(filter.waiterId ? { OR: [{ waiterId: filter.waiterId }, { waiterId: null }] } : {}),
    },
    include: floorInclude,
    orderBy: [{ zone: { sortOrder: 'asc' } }, { number: 'asc' }],
  });

  return tables.map((t) => {
    const session = t.sessions[0] ?? null;
    const orders = session?.orders ?? [];
    const active = orders.filter((o) => UNDELIVERED.includes(o.status));
    const openCalls = [...new Set((session?.calls ?? []).map((c) => c.type))];
    const oldest = active
      .map((o) => orderClockStart(o))
      .sort((a, b) => a.getTime() - b.getTime())[0];
    const subtotal = orders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + orderTotal(o), 0);

    return {
      id: t.id,
      number: t.number,
      seats: t.seats,
      code: t.code,
      zone: { id: t.zone.id, name: t.zone.name },
      waiter: t.waiter,
      status: deriveTableStatus({
        sessionStatus: session?.status ?? null,
        orderStatuses: orders.map((o) => o.status),
        openCalls,
      }),
      delay: worst(
        active.map((o) =>
          delayLevel(now - orderClockStart(o).getTime(), {
            targetMinutes: o.targetMinutes,
            latePercent,
          }),
        ),
      ),
      elapsedMinutes: oldest ? minutesBetween(oldest, now) : null,
      sessionId: session?.id ?? null,
      openCalls,
      activeOrders: active.length,
      sessionTotal: session
        ? subtotal + calcServiceCharge(subtotal, Number(session.serviceChargePercent))
        : 0,
    };
  });
}
