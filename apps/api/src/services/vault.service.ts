import bcrypt from 'bcryptjs';
import { badRequest, conflict, forbidden, tooManyRequests, unauthorized } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { getSettings } from './settings.service.js';

/**
 * The admin "vault": reports, staff, tables and QR codes, and settings need a second, separate
 * admin PIN on top of the staff sign-in, so nobody who picks up a signed-in admin device can
 * read the money or change PINs and settings. An unlock lasts a short while (see auth plugin).
 */

const MAX_FAILED = 5;
const FIRST_LOCK_MS = 5 * 60_000;
const MAX_LOCK_MS = 4 * 60 * 60_000;

async function settingsRow() {
  await getSettings(); // makes sure the row exists
  return prisma.settings.findUniqueOrThrow({ where: { id: 1 } });
}

export async function vaultIsSet(): Promise<boolean> {
  return (await settingsRow()).vaultPinHash !== null;
}

/** When the vault PIN last changed: unlocks from before then no longer count. */
export async function vaultChangedAt(): Promise<Date | null> {
  return (await settingsRow()).vaultChangedAt;
}

/** Checks the vault PIN, pausing all tries for a while after five wrong ones in a row. */
export async function checkVaultPin(pin: string): Promise<void> {
  const row = await settingsRow();
  if (!row.vaultPinHash) throw conflict('VAULT_NOT_SET');
  if (row.vaultLockedUntil && row.vaultLockedUntil > new Date()) {
    throw tooManyRequests('PIN_LOGIN_PAUSED', 'Too many wrong PINs', {
      minutes: Math.ceil((row.vaultLockedUntil.getTime() - Date.now()) / 60_000),
    });
  }
  if (!(await bcrypt.compare(pin, row.vaultPinHash))) {
    const failed = row.vaultFailures + 1;
    const lockMs =
      failed % MAX_FAILED === 0
        ? Math.min(MAX_LOCK_MS, FIRST_LOCK_MS * 2 ** (failed / MAX_FAILED - 1))
        : 0;
    await prisma.settings.update({
      where: { id: 1 },
      data: {
        vaultFailures: failed,
        ...(lockMs ? { vaultLockedUntil: new Date(Date.now() + lockMs) } : {}),
      },
    });
    throw unauthorized('INVALID_PIN');
  }
  if (row.vaultFailures > 0) {
    await prisma.settings.update({
      where: { id: 1 },
      data: { vaultFailures: 0, vaultLockedUntil: null },
    });
  }
}

/**
 * Sets the vault PIN. The first one may be set by any signed-in admin; changing it needs the
 * vault open (the route checks that). It must differ from the admin's own sign-in PIN, or the
 * second lock would add nothing.
 */
export async function setVaultPin(pin: string, adminId: string): Promise<Date> {
  const admin = await prisma.user.findUniqueOrThrow({ where: { id: adminId } });
  if (await bcrypt.compare(pin, admin.passwordHash)) throw badRequest('VAULT_PIN_IS_LOGIN_PIN');
  const changedAt = new Date();
  await prisma.settings.update({
    where: { id: 1 },
    data: {
      vaultPinHash: await bcrypt.hash(pin, 10),
      vaultChangedAt: changedAt,
      vaultFailures: 0,
      vaultLockedUntil: null,
    },
  });
  return changedAt;
}

export const vaultLocked = () => forbidden('VAULT_LOCKED');
