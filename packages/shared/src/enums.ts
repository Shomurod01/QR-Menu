/**
 * Domain enumerations shared by the API and the web client.
 * Values mirror the Prisma enums one-to-one.
 */

export const ROLES = ['ADMIN', 'WAITER', 'KITCHEN'] as const;
export type Role = (typeof ROLES)[number];

// The app is offered in Uzbek and Russian only. Stored texts keep an optional `en` field for older data.
export const LOCALES = ['uz', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'uz';

/** Lifecycle of a single order (one "round" placed by the table). */
export const ORDER_STATUSES = [
  'NEW',
  'ACCEPTED',
  'PREPARING',
  'READY',
  'DELIVERED',
  'PAID',
  'CANCELLED',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Orders that are still "moving" through the restaurant. */
export const ACTIVE_ORDER_STATUSES: readonly OrderStatus[] = [
  'NEW',
  'ACCEPTED',
  'PREPARING',
  'READY',
];

export const ORDER_SOURCES = ['GUEST', 'WAITER', 'PREORDER'] as const;
export type OrderSource = (typeof ORDER_SOURCES)[number];

export const SESSION_STATUSES = ['OPEN', 'BILL_REQUESTED', 'CLOSED'] as const;
export type SessionStatus = (typeof SESSION_STATUSES)[number];

/** Derived, display-level status of a table (never stored). */
export const TABLE_STATUSES = [
  'FREE',
  'OCCUPIED',
  'WAITING_ORDER',
  'IN_PROGRESS',
  'FOOD_READY',
  'BILL_REQUESTED',
] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const PAYMENT_METHODS = ['CASH', 'CARD', 'ONLINE'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const SERVICE_CALL_TYPES = ['WAITER', 'BILL'] as const;
export type ServiceCallType = (typeof SERVICE_CALL_TYPES)[number];

export const PREORDER_STATUSES = ['PENDING', 'CONFIRMED', 'SEATED', 'CANCELLED'] as const;
export type PreOrderStatus = (typeof PREORDER_STATUSES)[number];

/** Service-speed traffic light used on the admin table map and in alerts. */
export const DELAY_LEVELS = ['ON_TIME', 'WARNING', 'LATE'] as const;
export type DelayLevel = (typeof DELAY_LEVELS)[number];

/** How a table session is allowed to start (section 4 of the plan, anti-fraud). */
export const ORDER_GUARD_MODES = ['WAITER_CONFIRMS', 'WAITER_OPENS_TABLE'] as const;
export type OrderGuardMode = (typeof ORDER_GUARD_MODES)[number];
