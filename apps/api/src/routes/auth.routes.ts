import bcrypt from 'bcryptjs';
import { loginSchema, type MeDto } from '@qr-menu/shared';
import type { FastifyInstance } from 'fastify';
import { unauthorized } from '../lib/errors.js';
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

export async function authRoutes(app: FastifyInstance) {
  app.post(
    '/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const { username, password } = parse(loginSchema, req.body);
      const user = await prisma.user.findUnique({ where: { username: username.toLowerCase() } });
      // Always run bcrypt to keep timing similar for unknown users.
      const ok = await bcrypt.compare(
        password,
        user?.passwordHash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv',
      );
      if (!user || !user.active || !ok) throw unauthorized('INVALID_CREDENTIALS');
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
