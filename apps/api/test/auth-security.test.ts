/** Needs the seeded database, like order-flow.test.ts. */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';
import { withVault } from './vault-helper.js';

let app: FastifyInstance;

async function login(pin: string) {
  const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { pin } });
  const cookie = res.cookies.find((c) => c.name === 'qr_staff');
  return {
    status: res.statusCode,
    code: (res.json() as { error?: { code: string } }).error?.code,
    name: (res.json() as { name?: string }).name,
    headers: { cookie: `qr_staff=${cookie?.value}` },
  };
}

/** The admin, signed in with the vault open (changing PINs lives behind it). */
async function adminWithVault() {
  const admin = await login('1111');
  return { ...admin, headers: { cookie: await withVault(app, admin.headers.cookie) } };
}

const resetPause = () =>
  prisma.settings.update({ where: { id: 1 }, data: { pinFailures: 0, pinLockedUntil: null } });

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await resetPause();
  await app.close();
  await prisma.$disconnect();
});

describe('staff PIN sign-in', () => {
  it('signs in by PIN alone and knows who it is', async () => {
    expect((await login('2222')).name).toBe('Ali');
    expect((await login('5555')).name).toBe('Oshpaz');
  });

  it(
    'pauses PIN sign-in for everyone after five wrong PINs, until a correct one later',
    { timeout: 30_000 },
    async () => {
      for (let i = 0; i < 5; i++) expect((await login('9999')).code).toBe('INVALID_PIN');
      const paused = await login('1111');
      expect(paused.status).toBe(429);
      expect(paused.code).toBe('PIN_LOGIN_PAUSED');
      await prisma.settings.update({ where: { id: 1 }, data: { pinLockedUntil: new Date(0) } });
      expect((await login('1111')).status).toBe(200);
      const guard = await prisma.settings.findUniqueOrThrow({ where: { id: 1 } });
      expect(guard.pinFailures).toBe(0);
    },
  );

  it('refuses a PIN that another active staff member already has', async () => {
    const admin = await adminWithVault();
    const vali = await prisma.user.findUniqueOrThrow({ where: { username: 'vali' } });
    const res = await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${vali.id}`,
      headers: admin.headers,
      payload: { pin: '2222' },
    });
    expect(res.statusCode).toBe(409);
    expect((res.json() as { error: { code: string } }).error.code).toBe('PIN_TAKEN');
  });

  it('ends sessions opened before the PIN was changed', async () => {
    const admin = await adminWithVault();
    const waiter = await login('3333');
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
    expect((await login('7777')).name).toBe('Vali');
    await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${vali.id}`,
      headers: admin.headers,
      payload: { pin: '3333' },
    });
  });

  it('keeps admins signed in when they change their own PIN', async () => {
    const admin = await adminWithVault();
    const self = await prisma.user.findUniqueOrThrow({ where: { username: 'admin' } });
    await new Promise((r) => setTimeout(r, 1100));
    const put = await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${self.id}`,
      headers: admin.headers,
      payload: { pin: '8888' },
    });
    expect(put.statusCode).toBe(200);
    const cookie = put.cookies.find((c) => c.name === 'qr_staff');
    expect(cookie).toBeDefined();
    // A new sign-in (here: after the PIN change) also closes the vault opened before it.
    const headers = { cookie: await withVault(app, `qr_staff=${cookie!.value}`) };
    expect((await app.inject({ url: '/api/auth/me', headers })).statusCode).toBe(200);
    expect((await app.inject({ url: '/api/auth/me', headers: admin.headers })).statusCode).toBe(
      401,
    );
    await app.inject({
      method: 'PUT',
      url: `/api/admin/staff/${self.id}`,
      headers,
      payload: { pin: '1111' },
    });
  });

  it('keeps one device per account: a new sign-in or signing out ends the old one', async () => {
    const first = await login('3333');
    expect((await app.inject({ url: '/api/auth/me', headers: first.headers })).statusCode).toBe(
      200,
    );
    const second = await login('3333');
    const old = await app.inject({ url: '/api/auth/me', headers: first.headers });
    expect([old.statusCode, (old.json() as { error: { code: string } }).error.code]).toEqual([
      401,
      'SESSION_REPLACED',
    ]);
    expect((await app.inject({ url: '/api/auth/me', headers: second.headers })).statusCode).toBe(
      200,
    );
    await app.inject({ method: 'POST', url: '/api/auth/logout', headers: second.headers });
    expect((await app.inject({ url: '/api/auth/me', headers: second.headers })).statusCode).toBe(
      401,
    );
  });
});
