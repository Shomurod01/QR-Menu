import type { DelayLevel, OrderStatus, ServiceCallType } from './enums.js';

/**
 * Socket.IO contract. Events are deliberately small "something changed" signals:
 * clients re-fetch the affected resources, so the REST API stays the single source of truth.
 */

export type AlertKind =
  'NEW_ORDER' | 'ORDER_READY' | 'CALL' | 'DELAY' | 'PREORDER' | 'TABLE_FREED' | 'SUMMON';

export interface AlertPayload {
  kind: AlertKind;
  tableNumber: number | null;
  tableId: string | null;
  orderId?: string;
  orderNumber?: number;
  callType?: ServiceCallType;
  level?: DelayLevel;
  createdAt: string;
}

export interface ServerToClientEvents {
  'order:changed': (p: {
    orderId: string;
    sessionId: string | null;
    tableId: string | null;
    status: OrderStatus;
  }) => void;
  'session:changed': (p: { sessionId: string; tableId: string }) => void;
  'call:changed': (p: { callId: string; tableId: string }) => void;
  'floor:changed': () => void;
  'menu:changed': () => void;
  'preorder:changed': (p: { preOrderId: string }) => void;
  alert: (p: AlertPayload) => void;
  /** This account just signed in on another device; this one is signed out. */
  'staff:replaced': () => void;
}

export interface ClientToServerEvents {
  ping: (cb: (serverTime: string) => void) => void;
}

export const ROOMS = {
  admins: 'admins',
  kitchen: 'kitchen',
  waiters: 'waiters',
  waiter: (userId: string) => `waiter:${userId}`,
  session: (sessionId: string) => `session:${sessionId}`,
  menu: 'menu',
} as const;
