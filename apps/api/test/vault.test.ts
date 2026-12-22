/** Needs the seeded database; runs after the other files (vitest runs them one at a time). */
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { prisma } from '../src/lib/prisma.js';
import { TEST_VAULT_PIN, withVault } from './vault-helper.js';

let app: FastifyInstance;

async function staff(pin: string) {
  const res = await app.inject({ method: 'POST', url: '/api/auth/login', payload: { pin } });
  return `qr_staff=${res.cookies.find((c) => c.name === 'qr_staff')!.value}`;
}
const get = (url: string, cookie: string) => app.inject({ url, headers: { cookie } });
const code = (res: { json: () => unknown }) =>
  (res.json() as { error?: { code: string } }).error?.code;

beforeAll(async () => {
  app = await buildApp(loadConfig({ ...process.env, NODE_ENV: 'test' }));
  await app.ready();
});

afterAll(async () => {
  await prisma.settings.update({
    where: { id: 1 },
    data: { vaultFailures: 0, vaultLockedUntil: null },
  });
  await app.close();
  await prisma.$disconnect();
});

describe('admin vault (second PIN)', () => {
  it('keeps reports, staff, tables and settings shut until the vault PIN is entered', async () => {
    const admin = await staff('1111');
    for (const url of [
      '/api/admin/staff',
      '/api/admin/settings',
      '/api/admin/zones',
      '/api/admin/analytics/trend',
      '/api/admin/analytics/items',
      '/api/admin/analytics/daily',
      '/api/admin/analytics/daily?from=2026-01-01',
    ]) {
      const res = await get(url, admin);
      expect([url, res.statusCode, code(res)]).toEqual([url, 403, 'VAULT_LOCKED']);
    }
    // The floor page still works without it: the map, counts and timings, menu, orders.
    for (const url of [
      '/api/admin/floor',
      '/api/admin/floor-stats',
      '/api/admin/menu',
      '/api/admin/orders',
    ])
      expect([url, (await get(url, admin)).statusCode]).toEqual([url, 200]);

    const stats = (await get('/api/admin/floor-stats', admin)).json() as Record<string, unknown>;
    expect(Object.keys(stats).sort()).toEqual(['ordersCount', 'service']);

    const opened = await withVault(app, admin);
    for (const url of ['/api/admin/staff', '/api/admin/settings', '/api/admin/analytics/trend'])
      expect([url, (await get(url, opened)).statusCode]).toEqual([url, 200]);
  });

  it('is for admins only, and the unlock never works as a sign-in', async () => {
    const waiter = await staff('2222');
    expect((await get('/api/admin/vault', waiter)).statusCode).toBe(403);
    const opened = await withVault(app, await staff('1111'));
    const vaultOnly = opened.split('; ').find((c) => c.startsWith('qr_vault='))!;
    expect(
      (await get('/api/auth/me', vaultOnly.replace('qr_vault=', 'qr_staff='))).statusCode,
    ).toBe(401);
    expect((await get('/api/admin/staff', vaultOnly)).statusCode).toBe(401);
  });

  it('refuses the admin sign-in PIN as the vault PIN, and pauses after five wrong tries', async () => {
    const opened = await withVault(app, await staff('1111'));
    const same = await app.inject({
      method: 'PUT',
      url: '/api/admin/vault/pin',
      headers: { cookie: opened },
      payload: { pin: '1111' },
    });
    expect([same.statusCode, code(same)]).toEqual([400, 'VAULT_PIN_IS_LOGIN_PIN']);

    const admin = await staff('1111');
    const unlock = (pin: string) =>
      app.inject({
        method: 'POST',
        url: '/api/admin/vault/unlock',
        headers: { cookie: admin },
        payload: { pin },
      });
    for (let i = 0; i < 5; i++) expect((await unlock('0000')).statusCode).toBe(401);
    const paused = await unlock(TEST_VAULT_PIN);
    expect([paused.statusCode, code(paused)]).toEqual([429, 'PIN_LOGIN_PAUSED']);
  });

  it('closes again on lock, and a new vault PIN ends earlier unlocks', async () => {
    await prisma.settings.update({
      where: { id: 1 },
      data: { vaultFailures: 0, vaultLockedUntil: null },
    });
    const admin = await staff('1111');
    const opened = await withVault(app, admin);
    const lock = await app.inject({
      method: 'POST',
      url: '/api/admin/vault/lock',
      headers: { cookie: opened },
    });
    expect(lock.cookies.find((c) => c.name === 'qr_vault')?.value).toBe('');

    const older = await withVault(app, admin);
    await new Promise((r) => setTimeout(r, 1100));
    const change = await app.inject({
      method: 'PUT',
      url: '/api/admin/vault/pin',
      headers: { cookie: older },
      payload: { pin: '2468' },
    });
    expect(change.statusCode).toBe(200);
    expect((await get('/api/admin/staff', older)).statusCode).toBe(403);
    const newer = `${admin}; qr_vault=${change.cookies.find((c) => c.name === 'qr_vault')!.value}`;
    expect((await get('/api/admin/staff', newer)).statusCode).toBe(200);
    // Back to the PIN the other tests use.
    await app.inject({
      method: 'PUT',
      url: '/api/admin/vault/pin',
      headers: { cookie: newer },
      payload: { pin: TEST_VAULT_PIN },
    });
  });
});
