-- Pre-orders can be picked up instead of eaten in.
ALTER TABLE "Order" ADD COLUMN "takeaway" BOOLEAN NOT NULL DEFAULT false;
