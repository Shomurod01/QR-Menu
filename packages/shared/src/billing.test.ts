import { describe, expect, it } from 'vitest';
import { allocateProportionally, splitBill, splitEvenly } from './billing.js';

describe('splitEvenly', () => {
  it('distributes the remainder to the first parts', () => {
    expect(splitEvenly(10, 3)).toEqual([4, 3, 3]);
    expect(splitEvenly(24_000, 3)).toEqual([8_000, 8_000, 8_000]);
  });
  it('returns an empty list for zero parts', () => {
    expect(splitEvenly(100, 0)).toEqual([]);
  });
});

describe('allocateProportionally', () => {
  it('always sums to the total', () => {
    const shares = allocateProportionally(1_001, [1, 1, 1]);
    expect(shares.reduce((a, b) => a + b, 0)).toBe(1_001);
  });
  it('returns zeros when all weights are zero', () => {
    expect(allocateProportionally(500, [0, 0])).toEqual([0, 0]);
  });
});

describe('splitBill', () => {
  const guests = [
    { id: 'g1', label: 'Mehmon 1' },
    { id: 'g2', label: 'Mehmon 2' },
    { id: 'g3', label: 'Mehmon 3' },
  ];

  it('reproduces the 3-guest example from the project plan', () => {
    const result = splitBill({
      guests,
      serviceChargePercent: 0,
      lines: [
        { id: 'osh', name: 'Osh', unitPrice: 45_000, quantity: 1, guestIds: ['g1'] },
        { id: 'tea1', name: 'Choy', unitPrice: 8_000, quantity: 1, guestIds: ['g1'] },
        { id: 'lagmon', name: "Lag'mon", unitPrice: 38_000, quantity: 1, guestIds: ['g2'] },
        { id: 'cola', name: 'Kola', unitPrice: 10_000, quantity: 1, guestIds: ['g2'] },
        { id: 'shashlik', name: 'Shashlik', unitPrice: 55_000, quantity: 1, guestIds: ['g3'] },
        { id: 'tea3', name: 'Choy', unitPrice: 8_000, quantity: 1, guestIds: ['g3'] },
        {
          id: 'salad',
          name: 'Salat',
          unitPrice: 24_000,
          quantity: 1,
          guestIds: ['g1', 'g2', 'g3'],
        },
      ],
    });

    expect(result.guests.map((g) => g.total)).toEqual([61_000, 56_000, 71_000]);
    expect(result.total).toBe(188_000);
    expect(result.unassigned.lines).toHaveLength(0);
  });

  it('adds the service charge proportionally and keeps totals consistent', () => {
    const result = splitBill({
      guests: guests.slice(0, 2),
      serviceChargePercent: 10,
      lines: [
        { id: 'a', name: 'A', unitPrice: 30_000, quantity: 1, guestIds: ['g1'] },
        { id: 'b', name: 'B', unitPrice: 10_000, quantity: 1, guestIds: ['g2'] },
      ],
    });
    expect(result.serviceCharge).toBe(4_000);
    expect(result.guests.map((g) => g.serviceCharge)).toEqual([3_000, 1_000]);
    expect(result.guests.reduce((s, g) => s + g.total, 0)).toBe(result.total);
  });

  it('keeps unassigned items separate', () => {
    const result = splitBill({
      guests: guests.slice(0, 1),
      serviceChargePercent: 10,
      lines: [
        { id: 'a', name: 'A', unitPrice: 10_000, quantity: 2, guestIds: [] },
        { id: 'b', name: 'B', unitPrice: 5_000, quantity: 1, guestIds: ['g1'] },
      ],
    });
    expect(result.unassigned.subtotal).toBe(20_000);
    expect(result.subtotal).toBe(25_000);
    expect(result.guests[0]!.total + result.unassigned.total).toBe(result.total);
  });

  it("never loses a so'm when shares do not divide evenly", () => {
    const result = splitBill({
      guests,
      serviceChargePercent: 7,
      lines: [{ id: 'x', name: 'X', unitPrice: 10_001, quantity: 1, guestIds: ['g1', 'g2', 'g3'] }],
    });
    expect(result.guests.reduce((s, g) => s + g.total, 0)).toBe(result.total);
  });
});
