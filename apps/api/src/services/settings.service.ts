import type { SettingsDto, SettingsInput } from '@qr-menu/shared';
import { prisma } from '../lib/prisma.js';

const DEFAULTS: SettingsInput = {
  restaurantName: 'QR Menu',
  currency: "so'm",
  serviceChargePercent: 10,
  orderGuardMode: 'WAITER_CONFIRMS',
  lateMinutes: 5,
  publicBaseUrl: 'http://localhost:5173',
  address: 'Namangan viloyati, Chust tumani',
  openHours: '09:00 – 23:00',
  phone: '',
  instagram: '',
  telegram: '',
  mapPlace: '',
};

let cache: { value: SettingsDto; at: number } | null = null;
const TTL_MS = 10_000;

export async function getSettings(): Promise<SettingsDto> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.value;
  const row =
    (await prisma.settings.findUnique({ where: { id: 1 } })) ??
    (await prisma.settings.create({ data: { id: 1, ...DEFAULTS } }));
  const value: SettingsDto = {
    restaurantName: row.restaurantName,
    currency: row.currency,
    serviceChargePercent: Number(row.serviceChargePercent),
    orderGuardMode: row.orderGuardMode,
    lateMinutes: row.lateMinutes,
    publicBaseUrl: row.publicBaseUrl,
    address: row.address,
    openHours: row.openHours,
    phone: row.phone,
    instagram: row.instagram,
    telegram: row.telegram,
    mapPlace: row.mapPlace,
  };
  cache = { value, at: Date.now() };
  return value;
}

export async function updateSettings(input: SettingsInput): Promise<SettingsDto> {
  await prisma.settings.upsert({ where: { id: 1 }, create: { id: 1, ...input }, update: input });
  cache = null;
  return getSettings();
}
