-- Rename booking headcount: attendee_count → capacity
ALTER TABLE "bookings" RENAME COLUMN "attendee_count" TO "capacity";
ALTER TABLE "recurring_bookings" RENAME COLUMN "attendee_count" TO "capacity";
ALTER TABLE "bookings" RENAME CONSTRAINT "bookings_attendee_count_positive" TO "bookings_capacity_positive";
