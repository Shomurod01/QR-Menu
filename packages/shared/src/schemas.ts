import { z } from 'zod';
import {
  ORDER_GUARD_MODES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PREORDER_STATUSES,
  ROLES,
  SERVICE_CALL_TYPES,
} from './enums.js';

/**
 * Request validation schemas. The API validates every body with these and the web
 * client uses the inferred types, so both sides always agree on the contract.
 */

const id = z.string().min(1).max(64);
const money = z.number().int().min(0).max(1_000_000_000);
const note = z.string().trim().max(200);

export const localizedTextSchema = z.object({
  uz: z.string().trim().min(1).max(200),
  ru: z.string().trim().max(200).default(''),
  en: z.string().trim().max(200).default(''),
});
export type LocalizedText = z.infer<typeof localizedTextSchema>;

const localizedLongText = z.object({
  uz: z.string().trim().max(1000).default(''),
  ru: z.string().trim().max(1000).default(''),
  en: z.string().trim().max(1000).default(''),
});

// ───────────── Auth ─────────────
/** Staff sign in with a 4-digit PIN alone; every active staff member has a different one. */
export const pinSchema = z.string().regex(/^\d{4}$/, 'PIN must be 4 digits');
export const loginSchema = z.object({ pin: pinSchema });
export type LoginInput = z.infer<typeof loginSchema>;

// ───────────── Ordering ─────────────
export const orderItemInputSchema = z.object({
  menuItemId: id,
  quantity: z.number().int().min(1).max(50),
  note: note.optional(),
});
export type OrderItemInput = z.infer<typeof orderItemInputSchema>;

export const placeOrderSchema = z.object({
  items: z.array(orderItemInputSchema).min(1).max(100),
  note: note.optional(),
  /** Waiter-entered orders can be pre-assigned to a guest for bill splitting. */
  guestId: id.optional(),
});
export type PlaceOrderInput = z.infer<typeof placeOrderSchema>;

export const joinTableSchema = z.object({
  deviceId: z.string().min(8).max(64),
});

export const serviceCallSchema = z.object({
  type: z.enum(SERVICE_CALL_TYPES),
});
export type ServiceCallInput = z.infer<typeof serviceCallSchema>;

export const updateOrderStatusSchema = z.object({
  status: z.enum(ORDER_STATUSES),
  reason: z.string().trim().max(200).optional(),
});
export type UpdateOrderStatusInput = z.infer<typeof updateOrderStatusSchema>;

export const updateOrderItemSchema = z.object({
  quantity: z.number().int().min(1).max(50).optional(),
  note: note.optional(),
});

export const cancelSchema = z.object({
  reason: z.string().trim().min(2).max(200),
});

// ───────────── Bill splitting ─────────────
export const addGuestSchema = z.object({
  label: z.string().trim().min(1).max(40).optional(),
});

export const assignItemSchema = z.object({
  /** Empty array removes the assignment; several ids share the item equally. */
  guestIds: z.array(id).max(30),
});
export type AssignItemInput = z.infer<typeof assignItemSchema>;

export const closeSessionSchema = z.object({
  payments: z
    .array(
      z.object({
        method: z.enum(PAYMENT_METHODS),
        amount: money,
        guestId: id.optional(),
      }),
    )
    // Empty for the one-tap "table is free" button: the bill is settled without a payment method.
    .max(20),
});
export type CloseSessionInput = z.infer<typeof closeSessionSchema>;

// ───────────── Pre-orders ─────────────
export const createPreOrderSchema = z.object({
  customerName: z.string().trim().min(2).max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9\s()-]{7,20}$/, 'Invalid phone number'),
  partySize: z.number().int().min(1).max(100),
  /** Picks the food up instead of eating in. */
  takeaway: z.boolean().default(false),
  arrivalAt: z.iso.datetime({ offset: true }),
  tableId: id.optional(),
  note: note.optional(),
  items: z.array(orderItemInputSchema).min(1).max(100),
});
export type CreatePreOrderInput = z.infer<typeof createPreOrderSchema>;

export const updatePreOrderSchema = z.object({
  status: z.enum(PREORDER_STATUSES).optional(),
  /** Why the restaurant turned it down; the guest sees it on their order page. */
  reason: z.string().trim().max(200).optional(),
  tableId: id.nullable().optional(),
});

// ───────────── Admin: menu ─────────────
export const categorySchema = z.object({
  name: localizedTextSchema,
  icon: z.string().trim().max(8).default('🍽️'),
  targetMinutes: z.number().int().min(1).max(240),
  sortOrder: z.number().int().min(0).max(1000).default(0),
  active: z.boolean().default(true),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const menuItemSchema = z.object({
  categoryId: id,
  name: localizedTextSchema,
  description: localizedLongText.default({ uz: '', ru: '', en: '' }),
  ingredients: localizedLongText.default({ uz: '', ru: '', en: '' }),
  price: money,
  portion: z.string().trim().max(40).default(''),
  prepMinutes: z.number().int().min(0).max(240).default(10),
  imageUrl: z.string().trim().max(500).nullable().default(null),
  emoji: z.string().trim().max(16).nullable().default(null),
  tags: z.array(z.string().trim().max(20)).max(10).default([]),
  available: z.boolean().default(true),
  active: z.boolean().default(true),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});
export type MenuItemInput = z.infer<typeof menuItemSchema>;

export const availabilitySchema = z.object({ available: z.boolean() });

// ───────────── Admin: floor ─────────────
export const zoneSchema = z.object({
  name: z.string().trim().min(1).max(40),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export const tableSchema = z.object({
  number: z.number().int().min(1).max(9999),
  zoneId: id,
  seats: z.number().int().min(1).max(50),
  waiterId: id.nullable().default(null),
});
export type TableInput = z.infer<typeof tableSchema>;

export const assignWaiterSchema = z.object({
  tableIds: z.array(id).min(1),
  waiterId: id.nullable(),
});

// ───────────── Admin: staff ─────────────
export const createStaffSchema = z.object({
  name: z.string().trim().min(2).max(80),
  username: z
    .string()
    .trim()
    .min(3)
    .max(40)
    .regex(/^[a-z0-9._-]+$/i, 'Only letters, digits, dot, dash and underscore'),
  pin: pinSchema,
  role: z.enum(ROLES),
  phone: z.string().trim().max(30).optional(),
});
export type CreateStaffInput = z.infer<typeof createStaffSchema>;

export const updateStaffSchema = createStaffSchema
  .partial()
  .extend({ active: z.boolean().optional(), pin: pinSchema.optional() });
export type UpdateStaffInput = z.infer<typeof updateStaffSchema>;

// ───────────── Admin: settings ─────────────
export const settingsSchema = z.object({
  restaurantName: z.string().trim().min(1).max(80),
  currency: z.string().trim().min(1).max(8),
  serviceChargePercent: z.number().min(0).max(30),
  orderGuardMode: z.enum(ORDER_GUARD_MODES),
  lateMinutes: z.number().int().min(1).max(120),
  publicBaseUrl: z.string().trim().max(200),
  address: z.string().trim().max(160).default(''),
  openHours: z.string().trim().max(60).default(''),
  phone: z.string().trim().max(40).default(''),
  /** Username or link; the guest page turns either into a link. */
  instagram: z.string().trim().max(120).default(''),
  telegram: z.string().trim().max(120).default(''),
  /** Map link, or a place name to search for on the map. */
  mapPlace: z.string().trim().max(500).default(''),
});
export type SettingsInput = z.infer<typeof settingsSchema>;

// ───────────── Queries ─────────────
export const periodSchema = z.enum(['day', 'week', 'month']);
export type Period = z.infer<typeof periodSchema>;

export const dateRangeQuerySchema = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

export const ordersQuerySchema = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  tableId: id.optional(),
  date: z.iso.date().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
});
