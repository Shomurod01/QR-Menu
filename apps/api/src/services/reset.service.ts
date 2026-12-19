import { prisma } from '../lib/prisma.js';
import { hub } from '../realtime/hub.js';

/**
 * "Start from zero": deletes every order, payment, table visit, service call and pre-order, so
 * reports, history and the floor are empty. Menu, tables, QR codes, staff, shifts and settings stay.
 * Cannot be undone.
 */
export async function resetActivity(): Promise<void> {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "Payment", "OrderItemGuest", "OrderItem", "Order", "ServiceCall",
      "PreOrder", "SessionGuest", "TableSession"
    RESTART IDENTITY CASCADE
  `);
  hub.floorChanged();
}
