/**
 * Runs before the server starts in the container (after `prisma migrate deploy`).
 *
 * 1. On an empty database, imports starting data from IMPORT_SQL_B64 (gzip + base64 of a
 *    data-only SQL dump: settings, staff, zones, tables, menu). Does nothing once any user exists.
 * 2. If the QR base URL still points at localhost, switches it to the public URL
 *    (PUBLIC_BASE_URL, or RENDER_EXTERNAL_URL on Render) so printed QR codes work on phones.
 */
import { execFileSync } from 'node:child_process';
import { gunzipSync } from 'node:zlib';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.count();
  const b64 = process.env.IMPORT_SQL_B64;
  if (users === 0 && b64) {
    const sql = gunzipSync(Buffer.from(b64, 'base64')).toString('utf8');
    execFileSync('npx', ['prisma', 'db', 'execute', '--stdin', '--schema', 'prisma/schema.prisma'], {
      input: sql,
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    console.log('bootstrap: starting data imported');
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

main()
  .catch((e) => {
    console.error('bootstrap failed', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
