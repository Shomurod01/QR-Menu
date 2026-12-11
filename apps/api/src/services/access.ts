import type { Role } from '@qr-menu/shared';
import { forbidden } from '../lib/errors.js';

/** The authenticated staff member performing an action (null = anonymous guest). */
export interface Actor {
  id: string;
  role: Role;
  name: string;
}

/**
 * Every table belongs to exactly one waiter (section 4 of the plan). Waiters may act on
 * their own tables and on tables nobody is assigned to; admins may act on any table.
 */
export function assertCanServeTable(actor: Actor, table: { waiterId: string | null }): void {
  if (actor.role === 'ADMIN') return;
  if (actor.role === 'WAITER' && (table.waiterId === null || table.waiterId === actor.id)) return;
  throw forbidden('NOT_YOUR_TABLE');
}
