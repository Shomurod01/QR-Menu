/** Needs the seeded database, like order-flow.test.ts. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';

let app: FastifyInstance;

async function login(username: string, pin: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { username } });
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { userId: user.id, pin },
  });
  const cookie = res.cookies.find((c) => c.name === 'qr_staff');
  return {
    status: res.statusCode,
    code: (res.json() as { error?: { code: string } }).error?.code,
    headers: { cookie: `qr_staff=${cookie?.value}` },
  };
}

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('staff PIN sign-in', () => {
  it('lists active staff names for the sign-in screen, without logins', async () => {
    const res = await app.inject({ url: '/api/auth/staff' });
    const tiles = res.json() as Record<string, unknown>[];
    expect(tiles.map((t) => t.name)).toEqual(expect.arrayContaining(['Admin', 'Ali']));
    expect(Object.keys(tiles[0]!).sort()).toEqual(['id', 'name', 'role']);
  });

  it('locks the account after five wrong PINs and unlocks it with a new PIN', async () => {
    const admin = await login('admin', '1111');
    for (let i = 0; i < 5; i++) expect((await login('sardor', '9999')).code).toBe('INVALID_PIN');
    const locked = await login('sardor', '4444');
    expect(locked.status).toBe(429);
    expect(locked.code).toBe('ACCOUNT_LOCKED');

    const sardor = await prisma.user.findUniqueOrThrow({ where: { username: 'sardor' } });
    const staff = await app.inject({ url: '/api/admin/staff', headers: admin.headers });
    expect(
      (staff.json() as { id: string; locked: boolean }[]).find((s) => s.id === sardor.id)?.locked,
    ).toBe(true);

    await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${sardor.id}`,
      headers: admin.headers,
      payload: { pin: '4444' },
    });
    expect((await login('sardor', '4444')).status).toBe(200);
  });

  it('ends sessions opened before the PIN was changed', async () => {
    const admin = await login('admin', '1111');
    const waiter = await login('vali', '3333');
    expect(waiter.status).toBe(200);
    const me = () => app.inject({ url: '/api/auth/me', headers: waiter.headers });
    expect((await me()).statusCode).toBe(200);

    const vali = await prisma.user.findUniqueOrThrow({ where: { username: 'vali' } });
    // Signed in during an earlier second than the change.
    await new Promise((r) => setTimeout(r, 1100));
    const put = await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${vali.id}`,
      headers: admin.headers,
      payload: { pin: '7777' },
    });
    expect(put.statusCode).toBe(200);
    expect((await me()).statusCode).toBe(401);
    expect((await login('vali', '7777')).status).toBe(200);
    // Back to the seed PIN for the other tests.
    await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${vali.id}`,
      headers: admin.headers,
      payload: { pin: '3333' },
    });
  });
});
