import {
  LOCALES,
  createPreOrderSchema,
  joinTableSchema,
  placeOrderSchema,
  serviceCallSchema,
  type RestaurantInfoDto,
} from '@qr-menu/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { notFound, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { parse } from '../lib/validate.js';
import { hub } from '../realtime/hub.js';
import { placeOrder } from '../services/order.service.js';
import {
  createPreOrder,
  getPreOrderByCode,
  linkPreOrderByCode,
} from '../services/preorder.service.js';
import { tableRefInclude, toCategoryDto, toTableRef } from '../services/serializers.js';
import {
  createServiceCall,
  getSessionByToken,
  getSessionDto,
  joinTable,
} from '../services/session.service.js';
import { getSettings } from '../services/settings.service.js';

export const SESSION_HEADER = 'x-session-token';

async function guestSession(req: FastifyRequest) {
  const token = req.headers[SESSION_HEADER];
  if (typeof token !== 'string' || token.length < 16) throw unauthorized('SESSION_TOKEN_REQUIRED');
  return getSessionByToken(token);
}

/** Endpoints used by guests' phones: no account, no app install (section 5). */
export async function publicRoutes(app: FastifyInstance) {
  app.get('/restaurant', async (): Promise<RestaurantInfoDto> => {
    const s = await getSettings();
    return {
      name: s.restaurantName,
      currency: s.currency,
      serviceChargePercent: s.serviceChargePercent,
      orderGuardMode: s.orderGuardMode,
      locales: [...LOCALES],
      address: s.address,
      openHours: s.openHours,
      phone: s.phone,
      instagram: s.instagram,
      telegram: s.telegram,
      mapPlace: s.mapPlace,
    };
  });

  app.get('/menu', async () => {
    const categories = await prisma.category.findMany({
      where: { active: true },
      include: {
        items: { where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
      },
      orderBy: { sortOrder: 'asc' },
    });
    return categories.map(toCategoryDto);
  });

  app.get('/tables', async () => {
    const tables = await prisma.table.findMany({
      where: { active: true },
      include: tableRefInclude,
      orderBy: { number: 'asc' },
    });
    return tables.map(toTableRef);
  });

  app.get<{ Params: { code: string } }>('/tables/:code', async (req) => {
    const table = await prisma.table.findUnique({
      where: { code: req.params.code },
      include: tableRefInclude,
    });
    if (!table || !table.active) throw notFound('TABLE_NOT_FOUND');
    return toTableRef(table);
  });

  const guestLimit = { config: { rateLimit: { max: 20, timeWindow: '1 minute' } } };

  app.post<{ Params: { code: string } }>('/tables/:code/join', guestLimit, async (req) => {
    parse(joinTableSchema, req.body);
    return joinTable(req.params.code);
  });

  app.get('/session', async (req) => getSessionDto((await guestSession(req)).id));

  app.post('/session/orders', guestLimit, async (req, reply) => {
    const session = await guestSession(req);
    const input = parse(placeOrderSchema.omit({ guestId: true }), req.body);
    reply.code(201);
    return placeOrder(session.id, input, null);
  });

  app.post('/session/calls', guestLimit, async (req, reply) => {
    const session = await guestSession(req);
    const { type } = parse(serviceCallSchema, req.body);
    reply.code(201);
    return createServiceCall(session.id, type);
  });

  app.post('/session/preorder', guestLimit, async (req) => {
    const session = await guestSession(req);
    const { code } = parse(z.object({ code: z.string().trim().min(4).max(12) }), req.body);
    await linkPreOrderByCode(code, session.id, session.tableId);
    hub.sessionChanged({
      sessionId: session.id,
      tableId: session.tableId,
      waiterId: session.table.waiterId,
    });
    return getSessionDto(session.id);
  });

  app.post(
    '/preorders',
    { config: { rateLimit: { max: 5, timeWindow: '10 minutes' } } },
    async (req, reply) => {
      const input = parse(createPreOrderSchema, req.body);
      reply.code(201);
      return createPreOrder(input);
    },
  );

  // Shows the guest's name and phone: limit guessing of codes.
  app.get<{ Params: { code: string } }>('/preorders/:code', guestLimit, async (req) =>
    getPreOrderByCode(req.params.code),
  );
}
