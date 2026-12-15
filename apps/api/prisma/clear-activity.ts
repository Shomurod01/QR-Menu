/**
 * Start fresh for real work: deletes every order, payment, table session, service call,
 * pre-order and staff shift, so reports, history and the live floor all start from zero.
 * Staff accounts, menu, zones, tables (and their QR codes) and settings are kept.
 *
 *   pnpm db:clear-activity
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "Payment", "OrderItemGuest", "OrderItem", "Order", "ServiceCall",
      "PreOrder", "SessionGuest", "TableSession", "Shift"
    RESTART IDENTITY CASCADE
  `);
  console.log(
    '✔ Activity cleared: orders, payments, sessions, calls, pre-orders and shifts are empty.',
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
