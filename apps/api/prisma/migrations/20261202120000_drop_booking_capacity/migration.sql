-- One booker reserves the whole space; no per-booking headcount
ALTER TABLE "bookings" DROP CONSTRAINT IF EXISTS "bookings_capacity_positive";
ALTER TABLE "bookings" DROP COLUMN IF EXISTS "capacity";
ALTER TABLE "recurring_bookings" DROP COLUMN IF EXISTS "capacity";
