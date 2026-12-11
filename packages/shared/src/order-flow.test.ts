import { describe, expect, it } from 'vitest';
import { canTransition, nextStatusesFor } from './order-flow.js';

describe('order state machine', () => {
  it('lets the kitchen move an order through preparation', () => {
    expect(canTransition('ACCEPTED', 'PREPARING', 'KITCHEN')).toBe(true);
    expect(canTransition('PREPARING', 'READY', 'KITCHEN')).toBe(true);
  });

  it('only lets waiters mark orders as delivered', () => {
    expect(canTransition('READY', 'DELIVERED', 'WAITER')).toBe(true);
    expect(canTransition('READY', 'DELIVERED', 'KITCHEN')).toBe(false);
  });

  it('never allows leaving terminal states', () => {
    expect(nextStatusesFor('PAID', 'ADMIN')).toEqual([]);
    expect(nextStatusesFor('CANCELLED', 'ADMIN')).toEqual([]);
  });

  it('does not let a waiter cancel food that is already cooking', () => {
    expect(canTransition('PREPARING', 'CANCELLED', 'WAITER')).toBe(false);
    expect(canTransition('PREPARING', 'CANCELLED', 'ADMIN')).toBe(true);
  });
});
