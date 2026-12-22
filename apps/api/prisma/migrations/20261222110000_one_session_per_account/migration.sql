-- One signed-in device per account: only the newest sign-in token for this id is accepted.
ALTER TABLE "User" ADD COLUMN "sessionId" TEXT;
-- Every device signed in before this change has to enter its PIN again.
UPDATE "User" SET "sessionId" = gen_random_uuid()::text;
