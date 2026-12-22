import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import bcrypt from 'bcryptjs';
import {
  assignWaiterSchema,
  availabilitySchema,
  categorySchema,
  createStaffSchema,
  dateRangeQuerySchema,
  menuItemSchema,
  ordersQuerySchema,
  periodSchema,
  settingsSchema,
  tableSchema,
  updatePreOrderSchema,
  updateStaffSchema,
  zoneSchema,
  type StaffDto,
  type ZoneDto,
  loginSchema,
} from '@qr-menu/shared';
import type { FastifyInstance } from 'fastify';
import QRCode from 'qrcode';
import { z } from 'zod';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { toLocalDateString } from '../lib/dates.js';
import { prisma } from '../lib/prisma.js';
import { shortCode } from '../lib/random.js';
import { parse } from '../lib/validate.js';
import { actorOf } from '../plugins/auth.js';
import { hub } from '../realtime/hub.js';
import { dailySummary, itemRanking, revenueTrend } from '../services/analytics.service.js';
import { getFloor } from '../services/floor.service.js';
import { resetActivity } from '../services/reset.service.js';
import { findByPin } from '../services/pins.js';
import { listOrders } from '../services/order.service.js';
import { listPreOrders, updatePreOrder } from '../services/preorder.service.js';
import { toCategoryDto, toMenuItemDto } from '../services/serializers.js';
import { getSettings, updateSettings } from '../services/settings.service.js';
import {
  checkVaultPin,
  setVaultPin,
  vaultChangedAt,
  vaultIsSet,
  vaultLocked,
} from '../services/vault.service.js';

type IdParams = { Params: { id: string } };

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

/** Management panel (section 7). Every route requires the ADMIN role. */
/**
 * Admin routes behind the vault: reports (beyond today's figures on the floor page), staff, tables
 * and QR codes, settings and the reset. Calling a waiter to a table stays open.
 */
function inVault(method: string, url: string, query: unknown): boolean {
  const path = url.replace(/^\/api\/admin/, '');
  if (path === '/tables/:id/summon') return false;
  if (path === '/analytics/daily') {
    const day = (query as { from?: string; date?: string } | undefined) ?? {};
    const asked = day.from ?? day.date;
    return Boolean(asked) && asked !== toLocalDateString(new Date());
  }
  return (
    /^\/(analytics|zones|tables|staff|settings|reset-activity)(\/|$)/.test(path) &&
    method !== 'HEAD'
  );
}

export async function adminRoutes(app: FastifyInstance, opts: { uploadDir: string }) {
  app.addHook('preHandler', app.requireRole('ADMIN'));

  // The vault: these sections need the second admin PIN as well (see vault.service).
  app.addHook('preHandler', async (req, reply) => {
    if (!inVault(req.method, req.routeOptions.url ?? '', req.query)) return;
    const actor = actorOf(req);
    if (!app.vaultOpenFor(req, actor.id, await vaultChangedAt())) throw vaultLocked();
    app.openVault(reply, actor.id); // still in use: keep it open a while longer
  });

  app.get('/vault', async (req) => {
    const set = await vaultIsSet();
    return { set, open: set && app.vaultOpenFor(req, actorOf(req).id, await vaultChangedAt()) };
  });
  app.post(
    '/vault/unlock',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      await checkVaultPin(parse(loginSchema, req.body).pin);
      app.openVault(reply, actorOf(req).id);
      return { set: true, open: true };
    },
  );
  app.post('/vault/lock', async (_req, reply) => {
    app.closeVault(reply);
    return { set: await vaultIsSet(), open: false };
  });
  /** First time: any admin sets it. Afterwards: only with the vault open. */
  app.put('/vault/pin', async (req, reply) => {
    const actor = actorOf(req);
    const { pin } = parse(loginSchema, req.body);
    if ((await vaultIsSet()) && !app.vaultOpenFor(req, actor.id, await vaultChangedAt())) {
      throw vaultLocked();
    }
    await setVaultPin(pin, actor.id);
    app.openVault(reply, actor.id);
    return { set: true, open: true };
  });

  // ───────────── Live floor
  app.get('/floor', async () => getFloor());

  // ───────────── Menu
  app.get('/menu', async () => {
    const categories = await prisma.category.findMany({
      include: {
        items: { where: { active: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
      },
      orderBy: { sortOrder: 'asc' },
    });
    return categories.map(toCategoryDto);
  });

  app.post('/categories', async (req, reply) => {
    const data = parse(categorySchema, req.body);
    const c = await prisma.category.create({ data, include: { items: true } });
    hub.menuChanged();
    reply.code(201);
    return toCategoryDto(c);
  });

  app.put<IdParams>('/categories/:id', async (req) => {
    const data = parse(categorySchema, req.body);
    const c = await prisma.category.update({
      where: { id: req.params.id },
      data,
      include: { items: true },
    });
    hub.menuChanged();
    return toCategoryDto(c);
  });

  app.delete<IdParams>('/categories/:id', async (req, reply) => {
    const used = await prisma.menuItem.count({
      where: { categoryId: req.params.id, active: true },
    });
    if (used > 0) throw conflict('CATEGORY_NOT_EMPTY');
    await prisma.category.update({ where: { id: req.params.id }, data: { active: false } });
    hub.menuChanged();
    reply.code(204);
  });

  app.post('/menu-items', async (req, reply) => {
    const data = parse(menuItemSchema, req.body);
    const item = await prisma.menuItem.create({ data });
    hub.menuChanged();
    reply.code(201);
    return toMenuItemDto(item);
  });

  app.put<IdParams>('/menu-items/:id', async (req) => {
    const data = parse(menuItemSchema, req.body);
    const item = await prisma.menuItem.update({ where: { id: req.params.id }, data });
    hub.menuChanged();
    return toMenuItemDto(item);
  });

  /** Stop-list toggle ("tugagan"). */
  app.patch<IdParams>('/menu-items/:id/availability', async (req) => {
    const { available } = parse(availabilitySchema, req.body);
    const item = await prisma.menuItem.update({
      where: { id: req.params.id },
      data: { available },
    });
    hub.menuChanged();
    return toMenuItemDto(item);
  });

  /** Soft delete keeps order history intact. */
  app.delete<IdParams>('/menu-items/:id', async (req, reply) => {
    await prisma.menuItem.update({ where: { id: req.params.id }, data: { active: false } });
    hub.menuChanged();
    reply.code(204);
  });

  app.post('/uploads', async (req, reply) => {
    const file = await req.file({ limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
    if (!file) throw badRequest('FILE_REQUIRED');
    const ext = ALLOWED_IMAGE_TYPES[file.mimetype];
    if (!ext) throw badRequest('UNSUPPORTED_FILE_TYPE');
    await mkdir(opts.uploadDir, { recursive: true });
    const name = `${randomUUID()}${ext}`;
    await pipeline(file.file, createWriteStream(path.join(opts.uploadDir, name)));
    if (file.file.truncated) throw badRequest('FILE_TOO_LARGE');
    reply.code(201);
    return { url: `/uploads/${name}` };
  });

  // ───────────── Zones & tables
  app.get('/zones', async (): Promise<ZoneDto[]> =>
    prisma.zone.findMany({ orderBy: { sortOrder: 'asc' } }),
  );

  app.post('/zones', async (req, reply) => {
    const zone = await prisma.zone.create({ data: parse(zoneSchema, req.body) });
    reply.code(201);
    return zone;
  });

  app.put<IdParams>('/zones/:id', async (req) =>
    prisma.zone.update({ where: { id: req.params.id }, data: parse(zoneSchema, req.body) }),
  );

  app.delete<IdParams>('/zones/:id', async (req, reply) => {
    const used = await prisma.table.count({ where: { zoneId: req.params.id, active: true } });
    if (used > 0) throw conflict('ZONE_NOT_EMPTY');
    await prisma.table.deleteMany({
      where: { zoneId: req.params.id, active: false, sessions: { none: {} } },
    });
    await prisma.zone.delete({ where: { id: req.params.id } });
    reply.code(204);
  });

  app.post('/tables', async (req, reply) => {
    const data = parse(tableSchema, req.body);
    const exists = await prisma.table.findUnique({ where: { number: data.number } });
    if (exists?.active) throw conflict('TABLE_NUMBER_TAKEN');
    const table = exists
      ? await prisma.table.update({ where: { id: exists.id }, data: { ...data, active: true } })
      : await prisma.table.create({ data: { ...data, code: shortCode(10) } });
    hub.floorChanged();
    reply.code(201);
    return table;
  });

  app.put<IdParams>('/tables/:id', async (req) => {
    const data = parse(tableSchema, req.body);
    const clash = await prisma.table.findFirst({
      where: { number: data.number, id: { not: req.params.id } },
    });
    if (clash) throw conflict('TABLE_NUMBER_TAKEN');
    const table = await prisma.table.update({ where: { id: req.params.id }, data });
    hub.floorChanged();
    return table;
  });

  app.delete<IdParams>('/tables/:id', async (req, reply) => {
    const open = await prisma.tableSession.count({
      where: { tableId: req.params.id, status: { not: 'CLOSED' } },
    });
    if (open > 0) throw conflict('TABLE_IN_USE');
    await prisma.table.update({
      where: { id: req.params.id },
      data: { active: false, waiterId: null },
    });
    hub.floorChanged();
    reply.code(204);
  });

  /** Invalidates the printed QR code (e.g. if a photo of it leaked). */
  app.post<IdParams>('/tables/:id/regenerate-code', async (req) =>
    prisma.table.update({ where: { id: req.params.id }, data: { code: shortCode(10) } }),
  );

  /** Admin calls the table's waiter (every waiter when nobody is assigned): rings their phone. */
  app.post<IdParams>('/tables/:id/summon', async (req, reply) => {
    const table = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!table) throw notFound('TABLE_NOT_FOUND');
    hub.alert(
      { kind: 'SUMMON', tableId: table.id, tableNumber: table.number },
      { waiterId: table.waiterId },
    );
    return reply.code(204).send();
  });

  /** Shift change: re-assign one or many tables to a waiter (or unassign). */
  app.post('/tables/assign', async (req) => {
    const { tableIds, waiterId } = parse(assignWaiterSchema, req.body);
    if (waiterId) {
      const waiter = await prisma.user.findUnique({ where: { id: waiterId } });
      if (!waiter || waiter.role !== 'WAITER' || !waiter.active) throw notFound('WAITER_NOT_FOUND');
    }
    await prisma.table.updateMany({ where: { id: { in: tableIds } }, data: { waiterId } });
    hub.floorChanged();
    return getFloor();
  });

  app.get<IdParams & { Querystring: { format?: string } }>('/tables/:id/qr', async (req, reply) => {
    const table = await prisma.table.findUnique({ where: { id: req.params.id } });
    if (!table) throw notFound('TABLE_NOT_FOUND');
    const { publicBaseUrl } = await getSettings();
    const url = `${publicBaseUrl.replace(/\/$/, '')}/t/${table.code}`;
    const svg = await QRCode.toString(url, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' });
    reply.type('image/svg+xml').header('Cache-Control', 'no-store');
    return svg;
  });

  // ───────────── Staff
  const staffSelect = {
    id: true,
    name: true,
    username: true,
    role: true,
    phone: true,
    active: true,
    shifts: { where: { endedAt: null }, select: { id: true }, take: 1 },
    _count: { select: { tables: { where: { active: true } } } },
  } as const;

  const toStaff = (u: {
    id: string;
    name: string;
    username: string;
    role: StaffDto['role'];
    phone: string | null;
    active: boolean;
    shifts: { id: string }[];
    _count: { tables: number };
  }): StaffDto => ({
    id: u.id,
    name: u.name,
    username: u.username,
    role: u.role,
    phone: u.phone,
    active: u.active,
    onShift: u.shifts.length > 0,
    tablesCount: u._count.tables,
  });

  app.get('/staff', async () => {
    const users = await prisma.user.findMany({
      select: staffSelect,
      orderBy: [{ role: 'asc' }, { name: 'asc' }],
    });
    return users.map(toStaff);
  });

  app.post('/staff', async (req, reply) => {
    const { pin, username, ...rest } = parse(createStaffSchema, req.body);
    const login = username.toLowerCase();
    if (await prisma.user.findUnique({ where: { username: login } }))
      throw conflict('USERNAME_TAKEN');
    if (await findByPin(pin)) throw conflict('PIN_TAKEN');
    const user = await prisma.user.create({
      data: { ...rest, username: login, passwordHash: await bcrypt.hash(pin, 10) },
      select: staffSelect,
    });
    reply.code(201);
    return toStaff(user);
  });

  app.put<IdParams>('/staff/:id', async (req, reply) => {
    const { pin, username, ...rest } = parse(updateStaffSchema, req.body);
    const actor = actorOf(req);
    if (
      req.params.id === actor.id &&
      (rest.active === false || (rest.role && rest.role !== 'ADMIN'))
    ) {
      throw conflict('CANNOT_DEMOTE_SELF');
    }
    if (username) {
      const clash = await prisma.user.findFirst({
        where: { username: username.toLowerCase(), id: { not: req.params.id } },
      });
      if (clash) throw conflict('USERNAME_TAKEN');
    }
    // The PIN alone says who signs in, so two active people can't share one.
    if (pin && (await findByPin(pin, req.params.id))) throw conflict('PIN_TAKEN');
    const user = await prisma.user.update({
      where: { id: req.params.id },
      data: {
        ...rest,
        ...(username ? { username: username.toLowerCase() } : {}),
        // A new PIN signs the person out everywhere.
        ...(pin ? { passwordHash: await bcrypt.hash(pin, 10), passwordChangedAt: new Date() } : {}),
      },
      select: staffSelect,
    });
    if (rest.active === false || (rest.role && rest.role !== 'WAITER')) {
      await prisma.table.updateMany({ where: { waiterId: user.id }, data: { waiterId: null } });
      hub.floorChanged();
    }
    // The new PIN ends every session of that person, including this one when admins change
    // their own: sign them straight back in.
    if (pin && user.id === actor.id)
      await app.issueSession(reply, { id: user.id, role: user.role });
    return toStaff(user);
  });

  /** Reports to zero (see resetActivity). The body must say so, so no stray request can do it. */
  app.post('/reset-activity', async (req, reply) => {
    parse(z.object({ confirm: z.literal('RESET') }), req.body);
    await resetActivity();
    reply.code(204);
  });

  // ───────────── Settings
  app.get('/settings', async () => getSettings());
  app.put('/settings', async (req) => updateSettings(parse(settingsSchema, req.body)));

  // ───────────── Orders history
  app.get('/orders', async (req) => listOrders(parse(ordersQuerySchema, req.query)));

  // ───────────── Pre-orders
  app.get<{ Querystring: { date?: string } }>('/preorders', async (req) => {
    const { date } = parse(z.object({ date: z.iso.date().optional() }), req.query);
    return listPreOrders(date);
  });

  app.patch<IdParams>('/preorders/:id', async (req) =>
    updatePreOrder(req.params.id, parse(updatePreOrderSchema, req.body)),
  );

  // ───────────── Analytics
  app.get('/analytics/daily', async (req) => {
    const { from } = parse(dateRangeQuerySchema, req.query);
    return dailySummary(from);
  });

  app.get('/analytics/items', async (req) => {
    const q = parse(
      z.object({ period: periodSchema.default('day'), date: z.iso.date().optional() }),
      req.query,
    );
    return itemRanking(q.period, q.date);
  });

  app.get('/analytics/trend', async (req) => {
    const { days } = parse(
      z.object({ days: z.coerce.number().int().min(7).max(400).default(14) }),
      req.query,
    );
    return revenueTrend(days);
  });
}
