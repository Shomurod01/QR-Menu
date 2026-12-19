import fastifyCookie from '@fastify/cookie';
import fastifyJwt from '@fastify/jwt';
import type { Role } from '@qr-menu/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { forbidden, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import type { Actor } from '../services/access.js';

export const AUTH_COOKIE = 'qr_staff';
const TOKEN_TTL_SECONDS = 60 * 60 * 14; // one long shift

interface JwtPayload {
  sub: string;
  role: Role;
  /** Issued at, in seconds (set by the JWT library). */
  iat?: number;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}

declare module 'fastify' {
  interface FastifyRequest {
    actor: Actor | null;
  }
  interface FastifyInstance {
    issueSession(reply: FastifyReply, user: { id: string; role: Role }): Promise<void>;
    requireRole(...roles: Role[]): (req: FastifyRequest) => Promise<void>;
    verifyStaffCookie(cookieHeader: string | undefined): Promise<{ id: string; role: Role } | null>;
  }
}

/**
 * Resolves the cookie to an *active* user, so deactivated staff lose access immediately, and
 * refuses sessions signed before the user's last password change (a leaked password stops working
 * everywhere once it is changed).
 */
async function loadActor(payload: JwtPayload): Promise<Actor | null> {
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, role: true, name: true, active: true, passwordChangedAt: true },
  });
  if (!user?.active) return null;
  // iat has whole seconds: allow the second in which the password was changed.
  if ((payload.iat ?? 0) < Math.floor(user.passwordChangedAt.getTime() / 1000)) return null;
  return { id: user.id, role: user.role, name: user.name };
}

export default fp(async function authPlugin(
  app: FastifyInstance,
  opts: { secret: string; secure: boolean },
) {
  await app.register(fastifyCookie);
  await app.register(fastifyJwt, {
    secret: opts.secret,
    cookie: { cookieName: AUTH_COOKIE, signed: false },
    sign: { expiresIn: TOKEN_TTL_SECONDS },
  });

  app.decorateRequest('actor', null);

  app.decorate('issueSession', async (reply: FastifyReply, user: { id: string; role: Role }) => {
    const token = await reply.jwtSign({ sub: user.id, role: user.role });
    reply.setCookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: opts.secure,
      path: '/',
      maxAge: TOKEN_TTL_SECONDS,
    });
  });

  app.decorate('requireRole', (...roles: Role[]) => async (req: FastifyRequest) => {
    let payload: JwtPayload;
    try {
      payload = await req.jwtVerify<JwtPayload>();
    } catch {
      throw unauthorized();
    }
    const actor = await loadActor(payload);
    if (!actor) throw unauthorized();
    if (roles.length > 0 && !roles.includes(actor.role)) throw forbidden();
    req.actor = actor;
  });

  app.decorate('verifyStaffCookie', async (cookieHeader: string | undefined) => {
    if (!cookieHeader) return null;
    const token = app.parseCookie(cookieHeader)[AUTH_COOKIE];
    if (!token) return null;
    try {
      const payload = app.jwt.verify<JwtPayload>(token);
      const actor = await loadActor(payload);
      return actor ? { id: actor.id, role: actor.role } : null;
    } catch {
      return null;
    }
  });
});

/** Narrowing helper for route handlers behind `requireRole`. */
export function actorOf(req: FastifyRequest): Actor {
  if (!req.actor) throw unauthorized();
  return req.actor;
}
