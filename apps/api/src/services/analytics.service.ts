import {
  MINUTE_MS,
  PAYMENT_METHODS,
  delayLevel,
  stageDurations,
  type DailySummaryDto,
  type ItemRankRow,
  type ItemRankingDto,
  type Period,
  type RevenueTrendDto,
  type ServiceStatsDto,
} from '@qr-menu/shared';
import { addDays, parseLocalDate, startOfDay, toLocalDateString } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { asText, orderClockStart, orderTotal } from './serializers.js';

/**
 * Reports for the admin panel (sections 7.2–7.4). Aggregation happens in application code:
 * the data volume of a single restaurant per day/month is small, and this keeps the logic
 * readable and database-agnostic. Move to SQL views if you go multi-branch.
 */

const avg = (xs: number[]): number | null =>
  xs.length === 0 ? null : Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10;
const toMin = (ms: number | null) => (ms === null ? null : ms / MINUTE_MS);
const present = <T>(x: T | null): x is T => x !== null;

type TimedOrder = {
  createdAt: Date;
  scheduledFor: Date | null;
  acceptedAt: Date | null;
  readyAt: Date | null;
  deliveredAt: Date | null;
  targetMinutes: number;
};

/** An order counts as late in reports as soon as it exceeds its target time. */
export function serviceStats(orders: TimedOrder[]): ServiceStatsDto {
  const delivered = orders.filter((o) => o.deliveredAt);
  const stages = delivered.map((o) => stageDurations({ ...o, createdAt: orderClockStart(o) }));
  const late = delivered.filter(
    (o) =>
      delayLevel(o.deliveredAt!.getTime() - orderClockStart(o).getTime(), {
        targetMinutes: o.targetMinutes,
        lateMinutes: 100,
      }) !== 'ON_TIME',
  );
  return {
    avgAcceptMinutes: avg(stages.map((s) => toMin(s.acceptMs)).filter(present)),
    avgKitchenMinutes: avg(stages.map((s) => toMin(s.kitchenMs)).filter(present)),
    avgDeliveryMinutes: avg(stages.map((s) => toMin(s.deliveryMs)).filter(present)),
    avgTotalMinutes: avg(stages.map((s) => toMin(s.totalMs)).filter(present)),
    deliveredOrders: delivered.length,
    lateOrders: late.length,
    onTimeRate: delivered.length
      ? Math.round(((delivered.length - late.length) / delivered.length) * 100)
      : null,
  };
}

/** Takeaway pre-orders handed to the guest in [from, to): they never reach a table bill. */
function handedOverTakeaway(from: Date, to: Date) {
  return prisma.order.findMany({
    where: {
      takeaway: true,
      status: { in: ['DELIVERED', 'PAID'] },
      deliveredAt: { gte: from, lt: to },
    },
    include: { items: true },
  });
}

export async function dailySummary(date?: string): Promise<DailySummaryDto> {
  const from = parseLocalDate(date);
  const to = addDays(from, 1);
  const [sessions, orders, payments] = await Promise.all([
    prisma.tableSession.findMany({
      where: { status: 'CLOSED', closedAt: { gte: from, lt: to } },
      include: { guests: true, waiter: { select: { id: true, name: true } } },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: from, lt: to } },
      include: { items: true, waiter: { select: { id: true, name: true } } },
    }),
    prisma.payment.findMany({ where: { createdAt: { gte: from, lt: to } } }),
  ]);
  const takeaway = await handedOverTakeaway(from, to);

  // Table visits closed that day (pre-orders eaten in are part of their table's bill), plus
  // takeaway pre-orders handed over that day, each a check of its own.
  const takeawayRevenue = takeaway.reduce((s, o) => s + orderTotal(o), 0);
  const revenue = sessions.reduce((s, x) => s + x.total, 0) + takeawayRevenue;
  const checks = sessions.length + takeaway.length;
  const guestsCount =
    sessions.reduce((s, x) => s + Math.max(1, x.guests.length), 0) + takeaway.length;
  const validOrders = orders.filter((o) => o.status !== 'CANCELLED');

  const hourly = Array.from({ length: 24 }, (_, hour) => ({ hour, revenue: 0, orders: 0 }));
  for (const o of validOrders) {
    const bucket = hourly[o.createdAt.getHours()]!;
    bucket.orders += 1;
    bucket.revenue += orderTotal(o);
  }

  const waiterMap = new Map<
    string,
    DailySummaryDto['waiters'][number] & { deliveries: number[] }
  >();
  const waiterEntry = (w: { id: string; name: string }) => {
    if (!waiterMap.has(w.id)) {
      waiterMap.set(w.id, {
        waiterId: w.id,
        name: w.name,
        tables: 0,
        revenue: 0,
        avgDeliveryMinutes: null,
        deliveries: [],
      });
    }
    return waiterMap.get(w.id)!;
  };
  for (const s of sessions) {
    if (!s.waiter) continue;
    const e = waiterEntry(s.waiter);
    e.tables += 1;
    e.revenue += s.total;
  }
  for (const o of validOrders) {
    if (!o.waiter || !o.deliveredAt) continue;
    waiterEntry(o.waiter).deliveries.push(
      (o.deliveredAt.getTime() - orderClockStart(o).getTime()) / MINUTE_MS,
    );
  }

  return {
    date: toLocalDateString(from),
    revenue,
    ordersCount: validOrders.length,
    sessionsCount: sessions.length,
    takeawayCount: takeaway.length,
    takeawayRevenue,
    guestsCount,
    avgCheck: checks ? Math.round(revenue / checks) : 0,
    avgCheckPerGuest: guestsCount ? Math.round(revenue / guestsCount) : 0,
    cancelledOrders: orders.length - validOrders.length,
    hourly,
    payments: PAYMENT_METHODS.map((method) => {
      const list = payments.filter((p) => p.method === method);
      return { method, amount: list.reduce((s, p) => s + p.amount, 0), count: list.length };
    }),
    waiters: [...waiterMap.values()]
      .map(({ deliveries, ...w }) => ({ ...w, avgDeliveryMinutes: avg(deliveries) }))
      .sort((a, b) => b.revenue - a.revenue),
    service: serviceStats(validOrders),
  };
}

function periodRange(period: Period, date?: string) {
  const to = addDays(parseLocalDate(date), 1);
  const days = period === 'day' ? 1 : period === 'week' ? 7 : 30;
  return { from: addDays(to, -days), to };
}

/** Top-10 / bottom-10 dishes and revenue per category (section 7.3). */
export async function itemRanking(period: Period, date?: string): Promise<ItemRankingDto> {
  const { from, to } = periodRange(period, date);
  const [items, menu, categories] = await Promise.all([
    prisma.orderItem.findMany({
      where: {
        cancelled: false,
        order: { createdAt: { gte: from, lt: to }, status: { not: 'CANCELLED' } },
      },
      select: { menuItemId: true, quantity: true, unitPrice: true },
    }),
    prisma.menuItem.findMany({ where: { active: true } }),
    prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
  ]);

  const rows = new Map<string, ItemRankRow>(
    menu.map((m) => [
      m.id,
      { menuItemId: m.id, name: asText(m.name), categoryId: m.categoryId, quantity: 0, revenue: 0 },
    ]),
  );
  for (const i of items) {
    const row = rows.get(i.menuItemId);
    if (!row) continue; // item was removed from the menu
    row.quantity += i.quantity;
    row.revenue += i.quantity * i.unitPrice;
  }

  const all = [...rows.values()];
  const top = [...all]
    .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
    .slice(0, 10);
  const bottom = [...all]
    .sort((a, b) => a.quantity - b.quantity || a.revenue - b.revenue)
    .slice(0, 10);

  return {
    period,
    from: toLocalDateString(from),
    to: toLocalDateString(addDays(to, -1)),
    top,
    bottom,
    categories: categories
      .map((c) => {
        const list = all.filter((r) => r.categoryId === c.id);
        return {
          categoryId: c.id,
          name: asText(c.name),
          icon: c.icon,
          revenue: list.reduce((s, r) => s + r.revenue, 0),
          quantity: list.reduce((s, r) => s + r.quantity, 0),
        };
      })
      .sort((a, b) => b.revenue - a.revenue),
  };
}

export async function revenueTrend(days = 14): Promise<RevenueTrendDto> {
  const to = addDays(startOfDay(new Date()), 1);
  const from = addDays(to, -days);
  const [sessions, orders, takeaway] = await Promise.all([
    prisma.tableSession.findMany({
      where: { status: 'CLOSED', closedAt: { gte: from, lt: to } },
      select: { closedAt: true, total: true },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: from, lt: to }, status: { not: 'CANCELLED' } },
      select: { createdAt: true },
    }),
    handedOverTakeaway(from, to),
  ]);
  const buckets = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = 0; i < days; i++) {
    const d = toLocalDateString(addDays(from, i));
    buckets.set(d, { date: d, revenue: 0, orders: 0 });
  }
  for (const s of sessions) {
    const b = buckets.get(toLocalDateString(s.closedAt!));
    if (b) b.revenue += s.total;
  }
  for (const o of takeaway) {
    const b = buckets.get(toLocalDateString(o.deliveredAt!));
    if (b) b.revenue += orderTotal(o);
  }
  for (const o of orders) {
    const b = buckets.get(toLocalDateString(o.createdAt));
    if (b) b.orders += 1;
  }
  return { days: [...buckets.values()] };
}
