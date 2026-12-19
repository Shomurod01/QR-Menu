-- Staff sign in with the PIN alone, so wrong PINs are counted for the whole restaurant.
ALTER TABLE "User" DROP COLUMN "failedLogins";
ALTER TABLE "User" DROP COLUMN "lockedUntil";
ALTER TABLE "Settings" ADD COLUMN "pinFailures" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Settings" ADD COLUMN "pinLockedUntil" TIMESTAMP(3);
