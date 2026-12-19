/**
 * End-to-end API tests: they run the real Fastify app against PostgreSQL.
 * They expect a migrated and seeded database (`pnpm db:reset`), which CI provides.
 */
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import type { JoinTableResponse, CategoryDto, OrderDto, SessionDetailDto } from '@qr-menu/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';

let app: FastifyInstance;

const json = <T>(res: LightMyRequestResponse) => res.json() as T;

async function login(username: string, pin: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { userId: user.id, pin },
  });
  expect(res.statusCode).toBe(200);
  const cookie = res.cookies.find((c) => c.name === 'qr_staff');
  expect(cookie).toBeDefined();
  const header = { cookie: `qr_staff=${cookie!.value}` };
  // Waiters must be on shift to work.
  await app.inject({ method: 'POST', url: '/api/auth/shift/start', headers: header });
  return header;
}

/** A free table assigned to `waiterUsername`, with any leftover session from earlier runs closed. */
async function freeTableOf(waiterUsername: string) {
  const table = await prisma.table.findFirstOrThrow({
    where: {
      active: true,
      waiter: { username: waiterUsername },
      sessions: { none: { status: { not: 'CLOSED' } } },
    },
    orderBy: { number: 'asc' },
  });
  return table;
}

async function availableItems() {
  const menu = json<CategoryDto[]>(await app.inject({ method: 'GET', url: '/api/public/menu' }));
  const items = menu.flatMap((c) => c.items);
  return { available: items.filter((i) => i.available), soldOut: items.find((i) => !i.available) };
}

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('auth', () => {
  it('rejects a wrong PIN', async () => {
    const admin = await prisma.user.findUniqueOrThrow({ where: { username: 'admin' } });
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { userId: admin.id, pin: '0000' },
    });
    expect(res.statusCode).toBe(401);
    expect(json<{ error: { code: string } }>(res).error.code).toBe('INVALID_PIN');
    await prisma.user.update({ where: { id: admin.id }, data: { failedLogins: 0 } });
  });

  it('keeps staff endpoints private', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/admin/floor' })).statusCode).toBe(401);
    const waiter = await login('ali', '2222');
    expect(
      (await app.inject({ method: 'GET', url: '/api/admin/floor', headers: waiter })).statusCode,
    ).toBe(403);
  });
});

describe('guest → waiter → kitchen → bill', () => {
  it('runs a full table visit', async () => {
    const table = await freeTableOf('vali');
    const { available, soldOut } = await availableItems();
    const [a, b] = available;

    // Two phones scan at the same moment: both must land in the same session.
    const [j1, j2] = await Promise.all(
      ['device-test-0001', 'device-test-0002'].map((deviceId) =>
        app.inject({
          method: 'POST',
          url: `/api/public/tables/${table.code}/join`,
          payload: { deviceId },
        }),
      ),
    );
    const s1 = json<JoinTableResponse>(j1!);
    const s2 = json<JoinTableResponse>(j2!);
    expect(s1.session.id).toBe(s2.session.id);
    const guest = { 'x-session-token': s1.sessionToken };

    // Sold-out dishes cannot be ordered.
    if (soldOut) {
      const res = await app.inject({
        method: 'POST',
        url: '/api/public/session/orders',
        headers: guest,
        payload: { items: [{ menuItemId: soldOut.id, quantity: 1 }] },
      });
      expect(json<{ error: { code: string } }>(res).error.code).toBe('ITEM_UNAVAILABLE');
    }

    // Guest order waits for the waiter (anti-fraud: WAITER_CONFIRMS).
    const placed = await app.inject({
      method: 'POST',
      url: '/api/public/session/orders',
      headers: guest,
      payload: {
        items: [
          { menuItemId: a!.id, quantity: 2 },
          { menuItemId: b!.id, quantity: 1 },
        ],
        note: 'Kamroq tuz',
      },
    });
    expect(placed.statusCode).toBe(201);
    const order = json<OrderDto>(placed);
    expect(order.status).toBe('NEW');
    expect(order.total).toBe(a!.price * 2 + b!.price);

    // Another waiter cannot touch this table.
    const ali = await login('ali', '2222');
    const foreign = await app.inject({
      method: 'PATCH',
      url: `/api/orders/${order.id}/status`,
      headers: ali,
      payload: { status: 'ACCEPTED' },
    });
    expect(json<{ error: { code: string } }>(foreign).error.code).toBe('NOT_YOUR_TABLE');

    // Waiter accepts; the kitchen sees it, cooks it, but cannot mark it delivered.
    const vali = await login('vali', '3333');
    const kitchen = await login('kitchen', '5555');
    const status = (who: Record<string, string>, s: string) =>
      app.inject({
        method: 'PATCH',
        url: `/api/orders/${order.id}/status`,
        headers: who,
        payload: { status: s },
      });

    expect((await status(vali, 'ACCEPTED')).statusCode).toBe(200);
    const queue = json<OrderDto[]>(
      await app.inject({ method: 'GET', url: '/api/kitchen/orders', headers: kitchen }),
    );
    expect(queue.some((o) => o.id === order.id)).toBe(true);
    expect((await status(kitchen, 'PREPARING')).statusCode).toBe(200);
    expect((await status(kitchen, 'READY')).statusCode).toBe(200);
    expect(json<{ error: { code: string } }>(await status(kitchen, 'DELIVERED')).error.code).toBe(
      'INVALID_STATUS_TRANSITION',
    );
    expect((await status(vali, 'DELIVERED')).statusCode).toBe(200);

    // Split: dish A belongs to guest 1, dish B is shared by both guests.
    const sessionUrl = `/api/sessions/${s1.session.id}`;
    const g1 = json<{ id: string }>(
      await app.inject({ method: 'POST', url: `${sessionUrl}/guests`, headers: vali, payload: {} }),
    );
    const g2 = json<{ id: string }>(
      await app.inject({ method: 'POST', url: `${sessionUrl}/guests`, headers: vali, payload: {} }),
    );
    const [lineA, lineB] = order.items;
    await app.inject({
      method: 'PUT',
      url: `/api/order-items/${lineA!.id}/guests`,
      headers: vali,
      payload: { guestIds: [g1.id] },
    });
    await app.inject({
      method: 'PUT',
      url: `/api/order-items/${lineB!.id}/guests`,
      headers: vali,
      payload: { guestIds: [g1.id, g2.id] },
    });

    const detail = json<SessionDetailDto>(
      await app.inject({ method: 'GET', url: sessionUrl, headers: vali }),
    );
    const perGuest = detail.bill.guests.map((g) => g.total);
    expect(perGuest.reduce((s, n) => s + n, 0)).toBe(detail.total);
    expect(detail.bill.unassigned.total).toBe(0);

    // Paying less than the total is refused; paying in full closes the table.
    const short = await app.inject({
      method: 'POST',
      url: `${sessionUrl}/close`,
      headers: vali,
      payload: { payments: [{ method: 'CASH', amount: detail.total - 1 }] },
    });
    expect(json<{ error: { code: string } }>(short).error.code).toBe('UNDERPAID');

    const closed = await app.inject({
      method: 'POST',
      url: `${sessionUrl}/close`,
      headers: vali,
      payload: {
        payments: detail.bill.guests.map((g, i) => ({
          method: i ? 'CARD' : 'CASH',
          amount: g.total,
          guestId: g.guestId,
        })),
      },
    });
    expect(closed.statusCode).toBe(200);

    const paid = await prisma.order.findUniqueOrThrow({ where: { id: order.id } });
    expect(paid.status).toBe('PAID');

    // The old QR session token is dead; a new scan starts a fresh session.
    const stale = await app.inject({ method: 'GET', url: '/api/public/session', headers: guest });
    expect(json<{ error: { code: string } }>(stale).error.code).toBe('SESSION_CLOSED');
  });
});
