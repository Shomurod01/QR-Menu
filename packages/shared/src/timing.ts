import type { DelayLevel } from './enums.js';

export const MINUTE_MS = 60_000;

export interface DelayThresholds {
  /** Target ("me'yoriy") time for the order, in minutes. */
  targetMinutes: number;
  /** Percentage of the target after which an order becomes LATE (default 150 %). */
  latePercent: number;
}

/**
 * ON_TIME  – elapsed ≤ target
 * WARNING  – target < elapsed ≤ target × latePercent
 * LATE     – beyond that
 */
export function delayLevel(
  elapsedMs: number,
  { targetMinutes, latePercent }: DelayThresholds,
): DelayLevel {
  const target = targetMinutes * MINUTE_MS;
  if (elapsedMs <= target) return 'ON_TIME';
  if (elapsedMs <= (target * latePercent) / 100) return 'WARNING';
  return 'LATE';
}

export function minutesBetween(
  from: Date | string,
  to: Date | string | number = Date.now(),
): number {
  const start = new Date(from).getTime();
  const end = typeof to === 'number' ? to : new Date(to).getTime();
  return Math.max(0, Math.floor((end - start) / MINUTE_MS));
}

export interface OrderTimestamps {
  createdAt: Date | string;
  acceptedAt?: Date | string | null;
  readyAt?: Date | string | null;
  deliveredAt?: Date | string | null;
}

export interface StageDurations {
  /** Order placed → accepted by waiter/kitchen. */
  acceptMs: number | null;
  /** Accepted → ready (kitchen). */
  kitchenMs: number | null;
  /** Ready → delivered to the table (waiter). */
  deliveryMs: number | null;
  /** Placed → delivered. */
  totalMs: number | null;
}

/** Shows *where* time was spent, so a delay can be attributed to the kitchen or to the waiter. */
export function stageDurations(o: OrderTimestamps): StageDurations {
  const t = (d?: Date | string | null) => (d ? new Date(d).getTime() : null);
  const created = t(o.createdAt)!;
  const accepted = t(o.acceptedAt);
  const ready = t(o.readyAt);
  const delivered = t(o.deliveredAt);
  return {
    acceptMs: accepted !== null ? accepted - created : null,
    kitchenMs: ready !== null ? ready - (accepted ?? created) : null,
    deliveryMs: delivered !== null && ready !== null ? delivered - ready : null,
    totalMs: delivered !== null ? delivered - created : null,
  };
}
