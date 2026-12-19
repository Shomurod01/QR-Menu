/** Needs the seeded database, like order-flow.test.ts. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';

let app: FastifyInstance;

async function login(username: string, password: string) {
  const res = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password },
  });
  const cookie = res.cookies.find((c) => c.name === 'qr_staff');
  return { status: res.statusCode, headers: { cookie: `qr_staff=${cookie?.value}` } };
}

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await app.close();
  await prisma.$disconnect();
});

describe('staff passwords', () => {
  it('lists staff still using a demo password', async () => {
    const admin = await login('admin', 'admin123');
    const res = await app.inject({ url: '/api/admin/weak-passwords', headers: admin.headers });
    expect(res.json()).toEqual(expect.arrayContaining(['admin', 'ali']));
  });

  it('ends sessions opened before a password change', async () => {
    const admin = await login('admin', 'admin123');
    const waiter = await login('vali', 'waiter123');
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
      payload: { password: 'new-strong-pass-1' },
    });
    expect(put.statusCode).toBe(200);
    expect((await me()).statusCode).toBe(401);

    const again = await login('vali', 'new-strong-pass-1');
    expect(again.status).toBe(200);
    expect((await app.inject({ url: '/api/auth/me', headers: again.headers })).statusCode).toBe(
      200,
    );

    const list = await app.inject({ url: '/api/admin/weak-passwords', headers: admin.headers });
    expect(list.json()).not.toContain('vali');
  });
});
