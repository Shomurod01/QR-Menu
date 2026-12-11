import type { OrderStatus, Role } from './enums.js';

/**
 * The order state machine (section 8 of the plan).
 *
 * NEW ──► ACCEPTED ──► PREPARING ──► READY ──► DELIVERED ──► PAID
 *   └──────────┴────────────┴──► CANCELLED (with a reason)
 *
 * PAID is only set by the system when the table bill is closed.
 */
const TRANSITIONS: Record<OrderStatus, Partial<Record<OrderStatus, readonly Role[]>>> = {
  NEW: {
    ACCEPTED: ['WAITER', 'KITCHEN', 'ADMIN'],
    CANCELLED: ['WAITER', 'ADMIN'],
  },
  ACCEPTED: {
    PREPARING: ['KITCHEN', 'ADMIN'],
    READY: ['KITCHEN', 'ADMIN'],
    CANCELLED: ['WAITER', 'ADMIN'],
  },
  PREPARING: {
    READY: ['KITCHEN', 'ADMIN'],
    CANCELLED: ['ADMIN'],
  },
  READY: {
    DELIVERED: ['WAITER', 'ADMIN'],
    CANCELLED: ['ADMIN'],
  },
  DELIVERED: {
    CANCELLED: ['ADMIN'],
  },
  PAID: {},
  CANCELLED: {},
};

export function canTransition(from: OrderStatus, to: OrderStatus, role: Role): boolean {
  return TRANSITIONS[from][to]?.includes(role) ?? false;
}

export function nextStatusesFor(from: OrderStatus, role: Role): OrderStatus[] {
  return (Object.entries(TRANSITIONS[from]) as [OrderStatus, readonly Role[]][])
    .filter(([, roles]) => roles.includes(role))
    .map(([status]) => status);
}

/** Name of the timestamp column that is stamped when an order enters a status. */
export const STATUS_TIMESTAMP: Record<OrderStatus, string> = {
  NEW: 'createdAt',
  ACCEPTED: 'acceptedAt',
  PREPARING: 'preparingAt',
  READY: 'readyAt',
  DELIVERED: 'deliveredAt',
  PAID: 'paidAt',
  CANCELLED: 'cancelledAt',
};
