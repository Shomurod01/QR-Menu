-- An order turns red a set number of minutes after its normal time, instead of a percentage.
ALTER TABLE "Settings" RENAME COLUMN "latePercent" TO "lateMinutes";
UPDATE "Settings" SET "lateMinutes" = 5;
ALTER TABLE "Settings" ALTER COLUMN "lateMinutes" SET DEFAULT 5;
