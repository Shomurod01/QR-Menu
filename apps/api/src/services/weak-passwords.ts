import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';

/** Passwords of the demo accounts (prisma/seed.ts), which appear in the README and the manual. */
const KNOWN = ['admin123', 'waiter123', 'kitchen123'];
const CACHE_MS = 10 * 60_000;

let cache: { at: number; logins: Promise<string[]> } | null = null;

/** Logins of active staff whose password is one of the published demo passwords. */
export function weakPasswordLogins(): Promise<string[]> {
  if (!cache || Date.now() - cache.at > CACHE_MS) {
    // bcrypt is slow on purpose; the result is cached and refreshed when passwords change.
    cache = { at: Date.now(), logins: check() };
    cache.logins.catch(() => (cache = null));
  }
  return cache.logins;
}

export function forgetWeakPasswords(): void {
  cache = null;
}

async function check(): Promise<string[]> {
  const users = await prisma.user.findMany({
    where: { active: true },
    select: { username: true, passwordHash: true },
    orderBy: { username: 'asc' },
  });
  const weak: string[] = [];
  for (const u of users) {
    for (const password of KNOWN) {
      if (await bcrypt.compare(password, u.passwordHash)) {
        weak.push(u.username);
        break;
      }
    }
  }
  return weak;
}
