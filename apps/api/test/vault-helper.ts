import type { FastifyInstance } from 'fastify';

/** The vault PIN the tests use; the first test to need the vault sets it. */
export const TEST_VAULT_PIN = '9753';

/** Adds an open vault to a signed-in admin's cookie header. */
export async function withVault(app: FastifyInstance, staffCookie: string): Promise<string> {
  const status = await app.inject({ url: '/api/admin/vault', headers: { cookie: staffCookie } });
  const { set } = status.json() as { set: boolean };
  const res = await app.inject({
    method: set ? 'POST' : 'PUT',
    url: set ? '/api/admin/vault/unlock' : '/api/admin/vault/pin',
    headers: { cookie: staffCookie },
    payload: { pin: TEST_VAULT_PIN },
  });
  const vault = res.cookies.find((c) => c.name === 'qr_vault');
  if (!vault) throw new Error(`could not open the vault: ${res.statusCode} ${res.body}`);
  return `${staffCookie}; qr_vault=${vault.value}`;
}
