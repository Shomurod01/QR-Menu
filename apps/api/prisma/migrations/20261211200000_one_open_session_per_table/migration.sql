-- A table can have at most one active session. Prisma cannot express partial indexes,
-- so this lives in raw SQL; the service layer handles the unique violation (P2002).
CREATE UNIQUE INDEX "TableSession_one_active_per_table"
  ON "TableSession" ("tableId")
  WHERE "status" <> 'CLOSED';
