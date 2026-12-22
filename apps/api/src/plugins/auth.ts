import fastifyCookie from '@fastify/cookie';
import { randomUUID } from 'node:crypto';
import fastifyJwt from '@fastify/jwt';
import type { Role } from '@qr-menu/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { forbidden, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { hub } from '../realtime/hub.js';
import type { Actor } from '../services/access.js';

export const AUTH_COOKIE = 'qr_staff';
export const VAULT_COOKIE = 'qr_vault';
/** An opened vault stays open this long after the last protected request. */
const VAULT_TTL_SECONDS = 15 * 60;
const TOKEN_TTL_SECONDS = 60 * 60 * 14; // one long shift

interface JwtPayload {
  sub: string;
  role: Role;
  /** Issued at, in seconds (set by the JWT library). */
  iat?: number;
  /** Set only on vault tokens, which never work as a staff sign-in. */
  vault?: true;
  /** Which sign-in this token belongs to; only the account's latest one is accepted. */
  sid?: string;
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
    /** The sign-in the request came with (see JwtPayload.sid). */
    staffSid: string | null;
  }
  interface FastifyInstance {
    issueSession(reply: FastifyReply, user: { id: string; role: Role }): Promise<void>;
    requireRole(...roles: Role[]): (req: FastifyRequest) => Promise<void>;
    verifyStaffCookie(
      cookieHeader: string | undefined,
    ): Promise<{ id: string; role: Role; sid: string | null } | null>;
    endSession(cookieHeader: string | undefined): Promise<void>;
    openVault(reply: FastifyReply, userId: string): void;
    closeVault(reply: FastifyReply): void;
    vaultOpenFor(req: FastifyRequest, userId: string, changedAt: Date | null): boolean;
  }
}

/**
 * Resolves the cookie to an *active* user, so deactivated staff lose access immediately, and
 * refuses sessions signed before the user's last password change (a leaked password stops working
 * everywhere once it is changed).
 */
async function loadActor(payload: JwtPayload): Promise<Actor | 'replaced' | null> {
  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: {
      id: true,
      role: true,
      name: true,
      active: true,
      passwordChangedAt: true,
      sessionId: true,
    },
  });
  if (!user?.active) return null;
  // One device per account: a newer sign-in (or signing out) ends this one.
  if (user.sessionId !== (payload.sid ?? null)) return 'replaced';
  // iat has whole seconds: allow the second in which the password was changed.
  if (payload.vault) return null;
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
  app.decorateRequest('staffSid', null);

  app.decorate('issueSession', async (reply: FastifyReply, user: { id: string; role: Role }) => {
    const sid = randomUUID();
    await prisma.user.update({ where: { id: user.id }, data: { sessionId: sid } });
    const token = await reply.jwtSign({ sub: user.id, role: user.role, sid });
    hub.staffSignedIn(user.id, sid);
    reply.setCookie(AUTH_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: opts.secure,
      path: '/',
      maxAge: TOKEN_TTL_SECONDS,
    });
  });

  const vaultCookie = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: opts.secure,
    path: '/api',
  };
  app.decorate('openVault', (reply: FastifyReply, userId: string) => {
    const token = app.jwt.sign(
      { sub: userId, role: 'ADMIN', vault: true, sid: reply.request.staffSid ?? undefined },
      { expiresIn: VAULT_TTL_SECONDS },
    );
    reply.setCookie(VAULT_COOKIE, token, { ...vaultCookie, maxAge: VAULT_TTL_SECONDS });
  });
  app.decorate('closeVault', (reply: FastifyReply) => {
    reply.clearCookie(VAULT_COOKIE, vaultCookie);
  });
  app.decorate('vaultOpenFor', (req: FastifyRequest, userId: string, changedAt: Date | null) => {
    const token = req.cookies[VAULT_COOKIE];
    if (!token) return false;
    try {
      const p = app.jwt.verify<JwtPayload>(token);
      const fresh = !changedAt || (p.iat ?? 0) >= Math.floor(changedAt.getTime() / 1000);
      // Bound to this sign-in, so it ends with it.
      const sameSignIn = (p.sid ?? null) === req.staffSid;
      return p.vault === true && p.sub === userId && fresh && sameSignIn;
    } catch {
      return false;
    }
  });

  app.decorate('requireRole', (...roles: Role[]) => async (req: FastifyRequest) => {
    let payload: JwtPayload;
    try {
      payload = await req.jwtVerify<JwtPayload>();
    } catch {
      throw unauthorized();
    }
    const actor = await loadActor(payload);
    if (actor === 'replaced') throw unauthorized('SESSION_REPLACED');
    if (!actor) throw unauthorized();
    if (roles.length > 0 && !roles.includes(actor.role)) throw forbidden();
    req.actor = actor;
    req.staffSid = payload.sid ?? null;
  });

  // Signing out ends the sign-in on the server too, so a copied cookie stops working.
  app.decorate('endSession', async (cookieHeader: string | undefined) => {
    const token = cookieHeader ? app.parseCookie(cookieHeader)[AUTH_COOKIE] : undefined;
    if (!token) return;
    try {
      const p = app.jwt.verify<JwtPayload>(token);
      if (p.vault) return;
      await prisma.user.updateMany({
        where: { id: p.sub, sessionId: p.sid ?? null },
        data: { sessionId: randomUUID() },
      });
    } catch {
      // An expired or foreign token has nothing left to end.
    }
  });

  app.decorate('verifyStaffCookie', async (cookieHeader: string | undefined) => {
    if (!cookieHeader) return null;
    const token = app.parseCookie(cookieHeader)[AUTH_COOKIE];
    if (!token) return null;
    try {
      const payload = app.jwt.verify<JwtPayload>(token);
      const actor = await loadActor(payload);
      return actor && actor !== 'replaced'
        ? { id: actor.id, role: actor.role, sid: payload.sid ?? null }
        : null;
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
