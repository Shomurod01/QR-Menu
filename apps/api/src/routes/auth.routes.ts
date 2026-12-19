import bcrypt from 'bcryptjs';
import { loginSchema, type MeDto, type StaffTileDto } from '@qr-menu/shared';
import type { FastifyInstance } from 'fastify';
import { tooManyRequests, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { parse } from '../lib/validate.js';
import { AUTH_COOKIE, actorOf } from '../plugins/auth.js';

async function me(userId: string): Promise<MeDto> {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    include: { shifts: { where: { endedAt: null }, take: 1 } },
  });
  const shift = user.shifts[0];
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    shift: shift ? { id: shift.id, startedAt: shift.startedAt.toISOString() } : null,
  };
}

/** Wrong PINs allowed in a row before the account locks, and how long the first lock lasts. */
const MAX_FAILED = 5;
const FIRST_LOCK_MS = 15 * 60_000;
const MAX_LOCK_MS = 24 * 60 * 60_000;

/**
 * A 4-digit PIN can be guessed, so wrong attempts lock the account: 15 minutes after 5 wrong in a
 * row, then twice as long after every further 5 (up to a day). A correct PIN, or the admin setting
 * a new one, clears the count.
 */
function lockAfter(failed: number): Date | null {
  if (failed < MAX_FAILED || failed % MAX_FAILED !== 0) return null;
  const ms = Math.min(MAX_LOCK_MS, FIRST_LOCK_MS * 2 ** (failed / MAX_FAILED - 1));
  return new Date(Date.now() + ms);
}

export async function authRoutes(app: FastifyInstance) {
  /** Names for the sign-in screen: staff tap their name, then type their PIN. */
  app.get('/staff', async (): Promise<StaffTileDto[]> =>
    prisma.user.findMany({
      where: { active: true },
      select: { id: true, name: true, role: true },
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    }),
  );

  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { userId, pin } = parse(loginSchema, req.body);
      const user = await prisma.user.findUnique({ where: { id: userId } });
      if (!user || !user.active) throw unauthorized('INVALID_CREDENTIALS');
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        throw tooManyRequests('ACCOUNT_LOCKED', 'Too many wrong PINs', {
          minutes: Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000),
        });
      }
      if (!(await bcrypt.compare(pin, user.passwordHash))) {
        const failed = user.failedLogins + 1;
        const lockedUntil = lockAfter(failed);
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: failed, ...(lockedUntil ? { lockedUntil } : {}) },
        });
        throw unauthorized('INVALID_PIN');
      }
      if (user.failedLogins > 0 || user.lockedUntil) {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLogins: 0, lockedUntil: null },
        });
      }
      await app.issueSession(reply, user);
      return me(user.id);
    },
  );

  app.post('/logout', async (_req, reply) => {
    reply.clearCookie(AUTH_COOKIE, { path: '/' });
    return { ok: true };
  });

  app.get('/me', { preHandler: app.requireRole() }, async (req) => me(actorOf(req).id));

  /** Waiters start/end their shift (section 6, "Kirish va smena"). */
  app.post('/shift/start', { preHandler: app.requireRole() }, async (req) => {
    const actor = actorOf(req);
    const open = await prisma.shift.findFirst({ where: { userId: actor.id, endedAt: null } });
    if (!open) await prisma.shift.create({ data: { userId: actor.id } });
    return me(actor.id);
  });

  app.post('/shift/end', { preHandler: app.requireRole() }, async (req) => {
    const actor = actorOf(req);
    await prisma.shift.updateMany({
      where: { userId: actor.id, endedAt: null },
      data: { endedAt: new Date() },
    });
    return me(actor.id);
  });
}
