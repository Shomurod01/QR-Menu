import type { Prisma } from '@prisma/client';
import {
  delayLevel,
  type CategoryDto,
  type GuestDto,
  type LocalizedText,
  type MenuItemDto,
  type OrderDto,
  type ServiceCallDto,
  type TableRefDto,
} from '@qr-menu/shared';

/** Prisma `include` shapes reused across services so DTO mappers are fully typed. */
export const tableRefInclude = { zone: true } satisfies Prisma.TableInclude;

export const orderInclude = {
  items: { include: { guests: true }, orderBy: { id: 'asc' } },
  table: { include: tableRefInclude },
  waiter: { select: { id: true, name: true } },
} satisfies Prisma.OrderInclude;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;
type TableWithZone = Prisma.TableGetPayload<{ include: typeof tableRefInclude }>;

export const iso = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

export function asText(value: Prisma.JsonValue): LocalizedText {
  const v = (value ?? {}) as Partial<LocalizedText>;
  return { uz: v.uz ?? '', ru: v.ru ?? '', en: v.en ?? '' };
}

export function toTableRef(t: TableWithZone): TableRefDto {
  return { id: t.id, number: t.number, zone: t.zone.name, seats: t.seats };
}

export function toMenuItemDto(i: Prisma.MenuItemGetPayload<object>): MenuItemDto {
  return {
    id: i.id,
    categoryId: i.categoryId,
    name: asText(i.name),
    description: asText(i.description),
    ingredients: asText(i.ingredients),
    price: i.price,
    portion: i.portion,
    prepMinutes: i.prepMinutes,
    imageUrl: i.imageUrl,
    emoji: i.emoji,
    tags: i.tags,
    available: i.available,
    active: i.active,
    sortOrder: i.sortOrder,
  };
}

export function toCategoryDto(
  c: Prisma.CategoryGetPayload<{ include: { items: true } }>,
): CategoryDto {
  return {
    id: c.id,
    name: asText(c.name),
    icon: c.icon,
    targetMinutes: c.targetMinutes,
    sortOrder: c.sortOrder,
    active: c.active,
    items: c.items.map(toMenuItemDto),
  };
}

/** Timing starts at the scheduled arrival for pre-orders, otherwise when the order was placed. */
export function orderClockStart(o: { createdAt: Date; scheduledFor: Date | null }): Date {
  return o.scheduledFor && o.scheduledFor > o.createdAt ? o.scheduledFor : o.createdAt;
}

export function orderTotal(o: {
  items: { unitPrice: number; quantity: number; cancelled: boolean }[];
}) {
  return o.items.reduce((sum, i) => (i.cancelled ? sum : sum + i.unitPrice * i.quantity), 0);
}

export function toOrderDto(o: OrderWithRelations, lateMinutes: number, now = Date.now()): OrderDto {
  const end = o.deliveredAt?.getTime() ?? o.cancelledAt?.getTime() ?? o.paidAt?.getTime() ?? now;
  const elapsed = Math.max(0, end - orderClockStart(o).getTime());
  return {
    id: o.id,
    number: o.number,
    status: o.status,
    source: o.source,
    takeaway: o.takeaway,
    note: o.note,
    createdAt: o.createdAt.toISOString(),
    acceptedAt: iso(o.acceptedAt),
    preparingAt: iso(o.preparingAt),
    readyAt: iso(o.readyAt),
    deliveredAt: iso(o.deliveredAt),
    cancelledAt: iso(o.cancelledAt),
    cancelReason: o.cancelReason,
    scheduledFor: iso(o.scheduledFor),
    targetMinutes: o.targetMinutes,
    delay: delayLevel(elapsed, { targetMinutes: o.targetMinutes, lateMinutes }),
    total: o.status === 'CANCELLED' ? 0 : orderTotal(o),
    table: o.table ? toTableRef(o.table) : null,
    waiter: o.waiter,
    items: o.items.map((i) => ({
      id: i.id,
      menuItemId: i.menuItemId,
      name: asText(i.name),
      unitPrice: i.unitPrice,
      quantity: i.quantity,
      note: i.note,
      cancelled: i.cancelled,
      cancelReason: i.cancelReason,
      guestIds: i.guests.map((g) => g.guestId),
    })),
  };
}

export function toGuestDto(g: { id: string; label: string }): GuestDto {
  return { id: g.id, label: g.label };
}

export function toCallDto(
  c: Prisma.ServiceCallGetPayload<{ include: { table: { include: typeof tableRefInclude } } }>,
): ServiceCallDto {
  return {
    id: c.id,
    type: c.type,
    createdAt: c.createdAt.toISOString(),
    resolvedAt: iso(c.resolvedAt),
    table: toTableRef(c.table),
  };
}
