-- Staff sign in with a 4-digit PIN (kept in "passwordHash"); wrong PINs lock the account for a while.
ALTER TABLE "User" ADD COLUMN "failedLogins" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "lockedUntil" TIMESTAMP(3);
