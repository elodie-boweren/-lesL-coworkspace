-- CreateTable
CREATE TABLE "booking_invitees" (
    "booking_id" UUID NOT NULL,
    "member_id" UUID NOT NULL,
    "invited_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "booking_invitees_pkey" PRIMARY KEY ("booking_id","member_id")
);

-- CreateIndex
CREATE INDEX "booking_invitees_member_idx" ON "booking_invitees"("member_id");

-- AddForeignKey
ALTER TABLE "booking_invitees" ADD CONSTRAINT "booking_invitees_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_invitees" ADD CONSTRAINT "booking_invitees_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "members"("id") ON DELETE CASCADE ON UPDATE CASCADE;
