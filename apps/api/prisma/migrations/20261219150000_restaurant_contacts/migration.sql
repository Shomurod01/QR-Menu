-- Contact details shown to guests under the menu.
ALTER TABLE "Settings"
  ADD COLUMN "address" TEXT NOT NULL DEFAULT 'Namangan viloyati, Chust tumani',
  ADD COLUMN "openHours" TEXT NOT NULL DEFAULT '09:00 – 23:00',
  ADD COLUMN "phone" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "instagram" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "telegram" TEXT NOT NULL DEFAULT '';
