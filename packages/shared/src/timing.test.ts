import { describe, expect, it } from 'vitest';
import { MINUTE_MS, delayLevel, stageDurations } from './timing.js';

describe('delayLevel', () => {
  const t = { targetMinutes: 20, latePercent: 150 };
  it('classifies elapsed time against the target', () => {
    expect(delayLevel(10 * MINUTE_MS, t)).toBe('ON_TIME');
    expect(delayLevel(20 * MINUTE_MS, t)).toBe('ON_TIME');
    expect(delayLevel(25 * MINUTE_MS, t)).toBe('WARNING');
    expect(delayLevel(31 * MINUTE_MS, t)).toBe('LATE');
  });
});

describe('stageDurations', () => {
  it('attributes time to each stage', () => {
    const base = new Date('2026-12-11T12:00:00Z').getTime();
    const d = stageDurations({
      createdAt: new Date(base),
      acceptedAt: new Date(base + 2 * MINUTE_MS),
      readyAt: new Date(base + 17 * MINUTE_MS),
      deliveredAt: new Date(base + 20 * MINUTE_MS),
    });
    expect(d).toEqual({
      acceptMs: 2 * MINUTE_MS,
      kitchenMs: 15 * MINUTE_MS,
      deliveryMs: 3 * MINUTE_MS,
      totalMs: 20 * MINUTE_MS,
    });
  });
});
