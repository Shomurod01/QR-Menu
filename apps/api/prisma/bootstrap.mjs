/**
 * Runs before the server starts in the container, once migrations are applied (see start.mjs).
 *
 * 1. On an empty database, imports starting data from IMPORT_SQL_B64 (gzip + base64 of a
 *    data-only SQL dump: settings, staff, zones, tables, menu). Does nothing once any user exists.
 * 2. INITIAL_PINS ("login:1234,login2:5678") gives PINs to accounts that still have a password
 *    from the demo data, for the switch from passwords to PINs. Accounts already changed are
 *    never touched, so it is safe on every start.
 * 3. If the QR base URL still points at localhost, switches it to the public URL
 *    (PUBLIC_BASE_URL, or RENDER_EXTERNAL_URL on Render) so printed QR codes work on phones.
 */
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import bcrypt from 'bcryptjs';

/** Passwords of the demo accounts before staff signed in with PINs. */
const DEMO_PASSWORDS = ['admin123', 'waiter123', 'kitchen123'];

export async function bootstrap(prisma) {
  const users = await prisma.user.count();
  const b64 = process.env.IMPORT_SQL_B64;
  if (users === 0 && b64) {
    const sql = gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');
    execFileSync(
      'npx',
      ['prisma', 'db', 'execute', '--stdin', '--schema', 'prisma/schema.prisma'],
      {
        input: sql,
        stdio: ['pipe', 'inherit', 'inherit'],
      },
    );
    console.log('bootstrap: starting data imported');
  }

  for (const pair of (process.env.INITIAL_PINS ?? '').split(',').filter(Boolean)) {
    const [username, pin] = pair.split(':').map((v) => v.trim());
    if (!/^\d{4}$/.test(pin ?? '')) continue;
    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) continue;
    let demo = false;
    for (const old of DEMO_PASSWORDS) demo ||= await bcrypt.compare(old, user.passwordHash);
    if (!demo) continue;
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await bcrypt.hash(pin, 10), passwordChangedAt: new Date() },
    });
    console.log(`bootstrap: PIN set for ${username}`);
  }

  const publicUrl = process.env.PUBLIC_BASE_URL || process.env.RENDER_EXTERNAL_URL;
  if (publicUrl) {
    const { count } = await prisma.settings.updateMany({
      where: { publicBaseUrl: { contains: 'localhost' } },
      data: { publicBaseUrl: publicUrl },
    });
    if (count) console.log(`bootstrap: QR base URL set to ${publicUrl}`);
  }
}
