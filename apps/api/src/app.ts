import path from 'node:path';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import { Prisma } from '@prisma/client';
import Fastify, { type FastifyError } from 'fastify';
import type { AppConfig } from './config.js';
import { clientIp } from './lib/client-ip.js';
import { AppError } from './lib/errors.js';
import authPlugin from './plugins/auth.js';
import { adminRoutes } from './routes/admin.routes.js';
import { authRoutes } from './routes/auth.routes.js';
import { publicRoutes } from './routes/public.routes.js';
import { staffRoutes } from './routes/staff.routes.js';

export async function buildApp(config: AppConfig) {
  const isDev = config.NODE_ENV === 'development';
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: isDev ? 'info' : 'warn',
            transport: isDev
              ? { target: 'pino-pretty', options: { translateTime: 'HH:MM:ss' } }
              : undefined,
          },
    trustProxy: true,
  });

  await app.register(helmet, {
    // The SPA is served from the same origin; keep CSP permissive enough for Vite builds and uploads.
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'same-site' },
  });
  await app.register(cors, { origin: config.WEB_ORIGIN.split(','), credentials: true });
  // Limits protect the public guest endpoints; the integration tests make many calls from one IP.
  await app.register(rateLimit, {
    global: false,
    allowList: () => config.NODE_ENV === 'test',
    // req.ip trusts the whole X-Forwarded-For list, which visitors can write to.
    keyGenerator: (req) => clientIp(req.headers['x-forwarded-for'], req.socket.remoteAddress ?? ''),
  });
  await app.register(multipart);
  await app.register(authPlugin, {
    secret: config.JWT_SECRET,
    secure: config.NODE_ENV === 'production',
  });

  app.setErrorHandler((error: FastifyError | AppError, req, reply) => {
    if (error instanceof AppError) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: error.code, message: error.message, details: error.details } });
    }
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025')
        return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Not found' } });
      if (error.code === 'P2002')
        return reply
          .status(409)
          .send({ error: { code: 'ALREADY_EXISTS', message: 'Already exists' } });
    }
    if ('statusCode' in error && error.statusCode === 429) {
      return reply.status(429).send({ error: { code: 'RATE_LIMITED', message: error.message } });
    }
    if ('statusCode' in error && error.statusCode && error.statusCode < 500) {
      return reply
        .status(error.statusCode)
        .send({ error: { code: error.code ?? 'BAD_REQUEST', message: error.message } });
    }
    req.log.error({ err: error }, 'unhandled error');
    return reply
      .status(500)
      .send({ error: { code: 'INTERNAL', message: 'Internal server error' } });
  });

  app.get('/api/health', async () => ({ ok: true, time: new Date().toISOString() }));
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(publicRoutes, { prefix: '/api/public' });
  await app.register(staffRoutes, { prefix: '/api' });
  const uploadDir = path.resolve(config.UPLOAD_DIR);
  await app.register(adminRoutes, { prefix: '/api/admin', uploadDir });

  await app.register(fastifyStatic, { root: uploadDir, prefix: '/uploads/', decorateReply: false });

  // Single-container deploy: serve the built SPA and fall back to index.html for client routes.
  if (config.WEB_DIST) {
    const webRoot = path.resolve(config.WEB_DIST);
    await app.register(fastifyStatic, { root: webRoot, prefix: '/', wildcard: false });
    app.setNotFoundHandler((req, reply) => {
      if (
        req.method === 'GET' &&
        !req.url.startsWith('/api/') &&
        !req.url.startsWith('/uploads/')
      ) {
        return reply.sendFile('index.html', webRoot);
      }
      return reply.status(404).send({ error: { code: 'NOT_FOUND', message: 'Route not found' } });
    });
  }

  return app;
}
