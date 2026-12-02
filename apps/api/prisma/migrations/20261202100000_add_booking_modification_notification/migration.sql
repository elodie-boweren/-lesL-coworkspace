-- Align notification_type with mailTemplates (bookingModificationAccepted/Rejected)
ALTER TYPE "notification_type" ADD VALUE 'BOOKING_MODIFICATION';
