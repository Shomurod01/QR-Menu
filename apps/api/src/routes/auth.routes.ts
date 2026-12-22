import { loginSchema, type MeDto } from '@qr-menu/shared';
import type { FastifyInstance } from 'fastify';
import { tooManyRequests, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { parse } from '../lib/validate.js';
import { AUTH_COOKIE, actorOf } from '../plugins/auth.js';
import { findByPin } from '../services/pins.js';
import { getSettings } from '../services/settings.service.js';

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

/**
 * A 4-digit PIN with no name can be guessed, so wrong PINs are counted for the whole restaurant:
 * after 5 wrong in a row PIN sign-in pauses for 5 minutes, then twice as long after every further
 * 5, up to 4 hours. Staff already signed in keep working. A correct PIN clears the count.
 */
const MAX_FAILED = 5;
const FIRST_LOCK_MS = 5 * 60_000;
const MAX_LOCK_MS = 4 * 60 * 60_000;

function lockAfter(failed: number): Date | null {
  if (failed % MAX_FAILED !== 0) return null;
  const ms = Math.min(MAX_LOCK_MS, FIRST_LOCK_MS * 2 ** (failed / MAX_FAILED - 1));
  return new Date(Date.now() + ms);
}

export async function authRoutes(app: FastifyInstance) {
  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { pin } = parse(loginSchema, req.body);
      await getSettings(); // makes sure the settings row exists
      const guard = await prisma.settings.findUniqueOrThrow({ where: { id: 1 } });
      if (guard.pinLockedUntil && guard.pinLockedUntil > new Date()) {
        throw tooManyRequests('PIN_LOGIN_PAUSED', 'Too many wrong PINs', {
          minutes: Math.ceil((guard.pinLockedUntil.getTime() - Date.now()) / 60_000),
        });
      }
      const user = await findByPin(pin);
      if (!user) {
        const failed = guard.pinFailures + 1;
        const lockedUntil = lockAfter(failed);
        await prisma.settings.update({
          where: { id: 1 },
          data: { pinFailures: failed, ...(lockedUntil ? { pinLockedUntil: lockedUntil } : {}) },
        });
        throw unauthorized('INVALID_PIN');
      }
      if (guard.pinFailures > 0) {
        await prisma.settings.update({
          where: { id: 1 },
          data: { pinFailures: 0, pinLockedUntil: null },
        });
      }
      await app.issueSession(reply, user);
      return me(user.id);
    },
  );

  app.post('/logout', async (req, reply) => {
    await app.endSession(req.headers.cookie);
    reply.clearCookie(AUTH_COOKIE, { path: '/' });
    app.closeVault(reply);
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
