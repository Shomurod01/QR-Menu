/** Needs the seeded database; runs after the other files (vitest runs them one at a time). */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';
import { withVault } from './vault-helper.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('reset reports to zero', () => {
  it('needs the admin and an explicit confirmation, then empties the activity', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { pin: '1111' },
    });
    const cookie = res.cookies.find((c) => c.name === 'qr_staff')!;
    const headers = { cookie: await withVault(app, `qr_staff=${cookie.value}`) };
    const waiter = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { pin: '2222' },
    });
    const waiterHeaders = {
      cookie: `qr_staff=${waiter.cookies.find((c) => c.name === 'qr_staff')!.value}`,
    };

    const reset = (h: Record<string, string>, payload: object) =>
      app.inject({ method: 'POST', url: '/api/admin/reset-activity', headers: h, payload });
    expect((await reset(waiterHeaders, { confirm: 'RESET' })).statusCode).toBe(403);
    expect((await reset(headers, {})).statusCode).toBe(400);

    const menuBefore = await prisma.menuItem.count();
    expect((await reset(headers, { confirm: 'RESET' })).statusCode).toBe(204);
    expect(await prisma.order.count()).toBe(0);
    expect(await prisma.tableSession.count()).toBe(0);
    expect(await prisma.menuItem.count()).toBe(menuBefore);
    expect(await prisma.user.count({ where: { active: true } })).toBeGreaterThan(0);

    const day = await app.inject({ url: '/api/admin/analytics/daily', headers });
    expect((day.json() as { revenue: number }).revenue).toBe(0);
  });
});
