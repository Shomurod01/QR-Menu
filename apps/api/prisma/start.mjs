/**
 * Container entry point: migrate, bootstrap, start the server.
 *
 * Starting the Prisma CLI takes many seconds on a small CPU, which a guest feels when the host
 * wakes a sleeping service. So the CLI runs only when a migration folder is not applied yet, and
 * everything happens in one Node process.
 */
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { bootstrap } from './bootstrap.mjs';
import { prisma } from '../dist/lib/prisma.js';

async function hasPendingMigrations() {
  const folders = readdirSync('prisma/migrations', { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
  try {
    const rows = await prisma.$queryRaw`
      SELECT migration_name FROM _prisma_migrations
      WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`;
    const applied = new Set(rows.map((r) => r.migration_name));
    return folders.some((f) => !applied.has(f));
  } catch {
    return true; // New database (no migrations table) or unreadable: let the CLI decide.
  }
}

try {
  if (await hasPendingMigrations()) {
    execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
      stdio: 'inherit',
      shell: process.platform === 'win32', // npx is npx.cmd there
    });
  }
  await bootstrap(prisma);
} catch (err) {
  console.error('startup failed', err);
  process.exit(1);
}

await import('../dist/server.js');
