import bcrypt from 'bcryptjs';
import { prisma } from '../lib/prisma.js';

/**
 * The active staff member with this PIN. PINs are stored as bcrypt hashes, so each one is
 * checked in turn; with a restaurant's handful of staff that is quick.
 */
export async function findByPin(pin: string, exceptUserId?: string) {
  const users = await prisma.user.findMany({
    where: { active: true, ...(exceptUserId ? { id: { not: exceptUserId } } : {}) },
  });
  for (const user of users) {
    if (await bcrypt.compare(pin, user.passwordHash)) return user;
  }
  return null;
}
