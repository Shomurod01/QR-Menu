import {
  addGuestSchema,
  assignItemSchema,
  cancelSchema,
  closeSessionSchema,
  placeOrderSchema,
  updateOrderItemSchema,
  updateOrderStatusSchema,
} from '@qr-menu/shared';
import type { FastifyInstance } from 'fastify';
import { parse } from '../lib/validate.js';
import { actorOf } from '../plugins/auth.js';
import { getFloor } from '../services/floor.service.js';
import {
  cancelOrderItem,
  listActiveOrders,
  listKitchenOrders,
  placeOrder,
  updateOrderItem,
  updateOrderStatus,
} from '../services/order.service.js';
import {
  addGuest,
  assignItem,
  closeSession,
  getSessionDetail,
  openSession,
  removeGuest,
  resolveServiceCall,
} from '../services/session.service.js';

type IdParams = { Params: { id: string } };

/** Waiter app + kitchen display + shared order operations (sections 6 and 8). */
export async function staffRoutes(app: FastifyInstance) {
  const service = { preHandler: app.requireRole('WAITER', 'ADMIN') };
  const anyStaff = { preHandler: app.requireRole('WAITER', 'KITCHEN', 'ADMIN') };
  const kitchen = { preHandler: app.requireRole('KITCHEN', 'ADMIN') };
  // Running a table (open, add orders, guests, calls, free it) is the waiter's job; admins watch.
  const waiterOnly = { preHandler: app.requireRole('WAITER') };

  // ── Waiter: "My tables"
  app.get('/waiter/tables', service, async (req) => {
    const actor = actorOf(req);
    return getFloor(actor.role === 'WAITER' ? { waiterId: actor.id } : {});
  });

  app.get('/waiter/orders', service, async (req) => listActiveOrders(actorOf(req)));

  // ── Table sessions
  app.post<IdParams>('/tables/:id/session', waiterOnly, async (req) => {
    const session = await openSession(req.params.id, actorOf(req));
    return getSessionDetail(session.id, actorOf(req));
  });

  app.get<IdParams>('/sessions/:id', service, async (req) =>
    getSessionDetail(req.params.id, actorOf(req)),
  );

  app.post<IdParams>('/sessions/:id/orders', waiterOnly, async (req, reply) => {
    const input = parse(placeOrderSchema, req.body);
    reply.code(201);
    return placeOrder(req.params.id, input, actorOf(req));
  });

  app.post<IdParams>('/sessions/:id/guests', waiterOnly, async (req, reply) => {
    const { label } = parse(addGuestSchema, req.body ?? {});
    reply.code(201);
    return addGuest(req.params.id, actorOf(req), label);
  });

  app.delete<{ Params: { id: string; guestId: string } }>(
    '/sessions/:id/guests/:guestId',
    waiterOnly,
    async (req, reply) => {
      await removeGuest(req.params.id, req.params.guestId, actorOf(req));
      reply.code(204);
    },
  );

  app.post<IdParams>('/sessions/:id/close', waiterOnly, async (req) => {
    const input = parse(closeSessionSchema, req.body);
    return closeSession(req.params.id, input, actorOf(req));
  });

  // ── Orders
  app.patch<IdParams>('/orders/:id/status', anyStaff, async (req) => {
    const { status, reason } = parse(updateOrderStatusSchema, req.body);
    return updateOrderStatus(req.params.id, status, actorOf(req), reason);
  });

  app.patch<IdParams>('/order-items/:id', service, async (req) =>
    updateOrderItem(req.params.id, parse(updateOrderItemSchema, req.body), actorOf(req)),
  );

  app.post<IdParams>('/order-items/:id/cancel', service, async (req) => {
    const { reason } = parse(cancelSchema, req.body);
    return cancelOrderItem(req.params.id, reason, actorOf(req));
  });

  app.put<IdParams>('/order-items/:id/guests', waiterOnly, async (req, reply) => {
    const { guestIds } = parse(assignItemSchema, req.body);
    await assignItem(req.params.id, guestIds, actorOf(req));
    reply.code(204);
  });

  // ── Service calls
  app.post<IdParams>('/calls/:id/resolve', waiterOnly, async (req, reply) => {
    await resolveServiceCall(req.params.id, actorOf(req));
    reply.code(204);
  });

  // ── Kitchen display
  app.get('/kitchen/orders', kitchen, async () => listKitchenOrders());
}
