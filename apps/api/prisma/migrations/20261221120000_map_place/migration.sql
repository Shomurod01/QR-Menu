-- Where the guest map button leads: a map link, or the name of the place to search for.
ALTER TABLE "Settings" ADD COLUMN "mapPlace" TEXT NOT NULL DEFAULT '';
