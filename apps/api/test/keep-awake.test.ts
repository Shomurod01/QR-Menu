import { describe, expect, it } from 'vitest';
import { isAwakeHour } from '../src/jobs/keep-awake.js';

describe('isAwakeHour (Asia/Tashkent, UTC+5)', () => {
  it.each([
    ['2026-12-15T00:59:00Z', false], // 05:59
    ['2026-12-15T01:00:00Z', true], // 06:00
    ['2026-12-15T19:00:00Z', true], // 00:00
    ['2026-12-15T20:59:00Z', true], // 01:59
    ['2026-12-15T21:00:00Z', false], // 02:00
  ])('%s → %s', (iso, awake) => {
    expect(isAwakeHour(new Date(iso))).toBe(awake);
  });
});
