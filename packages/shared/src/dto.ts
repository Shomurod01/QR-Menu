import type {
  DelayLevel,
  Locale,
  OrderGuardMode,
  OrderSource,
  OrderStatus,
  PaymentMethod,
  PreOrderStatus,
  Role,
  ServiceCallType,
  SessionStatus,
  TableStatus,
} from './enums.js';
import type { SplitBillResult } from './billing.js';
import type { LocalizedText, SettingsInput } from './schemas.js';

/** Response shapes returned by the API (dates are ISO strings on the wire). */

export interface RestaurantInfoDto {
  name: string;
  currency: string;
  serviceChargePercent: number;
  orderGuardMode: OrderGuardMode;
  locales: Locale[];
  address: string;
  openHours: string;
  phone: string;
  instagram: string;
  telegram: string;
  mapPlace: string;
}

export interface MenuItemDto {
  id: string;
  categoryId: string;
  name: LocalizedText;
  description: LocalizedText;
  ingredients: LocalizedText;
  price: number;
  portion: string;
  prepMinutes: number;
  imageUrl: string | null;
  emoji: string | null;
  tags: string[];
  available: boolean;
  active: boolean;
  sortOrder: number;
}

export interface CategoryDto {
  id: string;
  name: LocalizedText;
  icon: string;
  targetMinutes: number;
  sortOrder: number;
  active: boolean;
  items: MenuItemDto[];
}

export interface UserRefDto {
  id: string;
  name: string;
}

export interface TableRefDto {
  id: string;
  number: number;
  zone: string;
  seats: number;
}

export interface OrderItemDto {
  id: string;
  menuItemId: string;
  name: LocalizedText;
  unitPrice: number;
  quantity: number;
  note: string | null;
  cancelled: boolean;
  cancelReason: string | null;
  guestIds: string[];
}

export interface OrderDto {
  id: string;
  number: number;
  status: OrderStatus;
  source: OrderSource;
  /** Pre-order to pick up, not eaten in. */
  takeaway: boolean;
  note: string | null;
  createdAt: string;
  acceptedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  scheduledFor: string | null;
  targetMinutes: number;
  delay: DelayLevel;
  total: number;
  table: TableRefDto | null;
  waiter: UserRefDto | null;
  items: OrderItemDto[];
}

export interface GuestDto {
  id: string;
  label: string;
}

export interface ServiceCallDto {
  id: string;
  type: ServiceCallType;
  createdAt: string;
  resolvedAt: string | null;
  table: TableRefDto;
}

export interface SessionDto {
  id: string;
  status: SessionStatus;
  openedAt: string;
  closedAt: string | null;
  table: TableRefDto;
  waiter: UserRefDto | null;
  orders: OrderDto[];
  guests: GuestDto[];
  calls: ServiceCallDto[];
  subtotal: number;
  serviceChargePercent: number;
  serviceCharge: number;
  total: number;
}

export interface SessionDetailDto extends SessionDto {
  bill: SplitBillResult;
  payments: { id: string; method: PaymentMethod; amount: number; guestId: string | null }[];
}

export interface JoinTableResponse {
  sessionToken: string;
  session: SessionDto;
}

export interface FloorTableDto {
  id: string;
  number: number;
  seats: number;
  code: string;
  zone: { id: string; name: string };
  waiter: UserRefDto | null;
  status: TableStatus;
  delay: DelayLevel | null;
  /** Minutes since the oldest undelivered order was placed. */
  elapsedMinutes: number | null;
  sessionId: string | null;
  openCalls: ServiceCallType[];
  activeOrders: number;
  sessionTotal: number;
}

export interface ZoneDto {
  id: string;
  name: string;
  sortOrder: number;
}

export interface StaffDto {
  id: string;
  name: string;
  username: string;
  role: Role;
  phone: string | null;
  active: boolean;
  onShift: boolean;
  tablesCount: number;
}

export interface MeDto {
  id: string;
  name: string;
  username: string;
  role: Role;
  shift: { id: string; startedAt: string } | null;
}

export interface PreOrderDto {
  id: string;
  code: string;
  customerName: string;
  phone: string;
  partySize: number;
  arrivalAt: string;
  status: PreOrderStatus;
  note: string | null;
  createdAt: string;
  table: TableRefDto | null;
  order: OrderDto;
}

export type SettingsDto = SettingsInput;

export interface Paginated<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

// ───────────── Analytics ─────────────
export interface ServiceStatsDto {
  avgAcceptMinutes: number | null;
  avgKitchenMinutes: number | null;
  avgDeliveryMinutes: number | null;
  avgTotalMinutes: number | null;
  deliveredOrders: number;
  lateOrders: number;
  onTimeRate: number | null;
}

/** What the floor page shows about today: counts and timings, never money. */
export interface FloorStatsDto {
  ordersCount: number;
  service: ServiceStatsDto;
}

export interface DailySummaryDto {
  date: string;
  revenue: number;
  ordersCount: number;
  sessionsCount: number;
  /** Takeaway pre-orders handed over that day, already included in revenue. */
  takeawayCount: number;
  takeawayRevenue: number;
  guestsCount: number;
  avgCheck: number;
  avgCheckPerGuest: number;
  cancelledOrders: number;
  hourly: { hour: number; revenue: number; orders: number }[];
  payments: { method: PaymentMethod; amount: number; count: number }[];
  waiters: {
    waiterId: string;
    name: string;
    tables: number;
    revenue: number;
    avgDeliveryMinutes: number | null;
  }[];
  service: ServiceStatsDto;
}

export interface ItemRankRow {
  menuItemId: string;
  name: LocalizedText;
  categoryId: string;
  quantity: number;
  revenue: number;
}

export interface ItemRankingDto {
  period: 'day' | 'week' | 'month';
  from: string;
  to: string;
  top: ItemRankRow[];
  bottom: ItemRankRow[];
  categories: {
    categoryId: string;
    name: LocalizedText;
    icon: string;
    revenue: number;
    quantity: number;
  }[];
}

export interface RevenueTrendDto {
  days: { date: string; revenue: number; orders: number }[];
}
