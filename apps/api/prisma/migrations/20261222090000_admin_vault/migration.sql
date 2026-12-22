-- A second, separate admin PIN that guards reports, staff, tables and QR codes, and settings.
ALTER TABLE "Settings"
  ADD COLUMN "vaultPinHash" TEXT,
  ADD COLUMN "vaultChangedAt" TIMESTAMP(3),
  ADD COLUMN "vaultFailures" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "vaultLockedUntil" TIMESTAMP(3);
