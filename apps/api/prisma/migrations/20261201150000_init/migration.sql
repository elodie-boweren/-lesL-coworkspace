-- CreateExtension
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- CreateEnum
CREATE TYPE "member_role" AS ENUM ('MEMBER', 'ADMIN');

-- CreateEnum
CREATE TYPE "account_status" AS ENUM ('PENDING_APPROVAL', 'ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "space_type" AS ENUM ('DESK', 'MEETING_ROOM');

-- CreateEnum
CREATE TYPE "booking_status" AS ENUM ('CONFIRMED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "event_visibility" AS ENUM ('PRIVATE', 'PUBLIC');

-- CreateEnum
CREATE TYPE "recurrence_frequency" AS ENUM ('WEEKLY');

-- CreateEnum
CREATE TYPE "notification_type" AS ENUM (
  'NEW_MEMBER_PENDING',
  'BOOKING_CONFIRMATION',
  'BOOKING_REMINDER',
  'BOOKING_CANCELLATION'
);

-- CreateTable
CREATE TABLE "members" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "member_role" NOT NULL,
    "account_status" "account_status" NOT NULL DEFAULT 'PENDING_APPROVAL',
    "first_name" TEXT,
    "last_name" TEXT,
    "phone" TEXT,
    "photo_url" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "members_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "spaces" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "space_type" "space_type" NOT NULL,
    "capacity" INTEGER NOT NULL,
    "is_archived" BOOLEAN NOT NULL DEFAULT false,
    "floor_plan_key" TEXT,
    "pos_x" DOUBLE PRECISION,
    "pos_y" DOUBLE PRECISION,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "spaces_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "spaces_capacity_positive" CHECK ("capacity" > 0)
);

-- CreateTable
CREATE TABLE "space_equipment" (
    "space_id" UUID NOT NULL,
    "equipment" TEXT NOT NULL,

    CONSTRAINT "space_equipment_pkey" PRIMARY KEY ("space_id","equipment")
);

-- CreateTable
CREATE TABLE "recurring_bookings" (
    "id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "frequency" "recurrence_frequency" NOT NULL,
    "weekday" INTEGER,
    "slot_start" TIME(0) NOT NULL,
    "slot_end" TIME(0) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "visibility" "event_visibility" NOT NULL DEFAULT 'PUBLIC',
    "attendee_count" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "recurring_bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "space_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "ends_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "booking_status" NOT NULL,
    "visibility" "event_visibility" NOT NULL DEFAULT 'PUBLIC',
    "attendee_count" INTEGER NOT NULL DEFAULT 1,
    "title" TEXT,
    "recurring_booking_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "bookings_ends_after_starts" CHECK ("ends_at" > "starts_at"),
    CONSTRAINT "bookings_attendee_count_positive" CHECK ("attendee_count" >= 1)
);

-- CreateTable
CREATE TABLE "notification_logs" (
    "id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "booking_id" UUID,
    "type" "notification_type" NOT NULL,
    "sent_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "notification_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "members_email_key" ON "members"("email");

-- CreateIndex
CREATE INDEX "members_status_idx" ON "members"("account_status");

-- CreateIndex
CREATE INDEX "bookings_member_starts_idx" ON "bookings"("member_id", "starts_at");

-- CreateIndex
CREATE INDEX "bookings_space_starts_idx" ON "bookings"("space_id", "starts_at");

-- AddForeignKey
ALTER TABLE "space_equipment" ADD CONSTRAINT "space_equipment_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_bookings" ADD CONSTRAINT "recurring_bookings_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recurring_bookings" ADD CONSTRAINT "recurring_bookings_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_space_id_fkey" FOREIGN KEY ("space_id") REFERENCES "spaces"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_recurring_booking_id_fkey" FOREIGN KEY ("recurring_booking_id") REFERENCES "recurring_bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notification_logs" ADD CONSTRAINT "notification_logs_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- BK-03: no overlapping CONFIRMED bookings on the same space (MLD §4)
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (
    "space_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" = 'CONFIRMED');

-- Client rule: a member cannot hold overlapping CONFIRMED bookings
ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_member_no_overlap"
  EXCLUDE USING gist (
    "member_id" WITH =,
    tstzrange("starts_at", "ends_at", '[)') WITH &&
  )
  WHERE ("status" = 'CONFIRMED');
