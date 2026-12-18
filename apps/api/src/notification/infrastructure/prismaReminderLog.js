const { randomUUID } = require('node:crypto');

const REMINDER_TYPE = 'BOOKING_REMINDER';

/**
 * Dedupes 24h booking reminders via NotificationLog (BOOKING_REMINDER).
 */
function createPrismaReminderLog(prisma) {
  return {
    async wasSent(bookingId) {
      const row = await prisma.notificationLog.findFirst({
        where: { bookingId, type: REMINDER_TYPE },
        select: { id: true },
      });
      return Boolean(row);
    },

    async markSent(bookingId, memberId) {
      await prisma.notificationLog.create({
        data: {
          id: randomUUID(),
          memberId,
          bookingId,
          type: REMINDER_TYPE,
          sentAt: new Date(),
        },
      });
    },
  };
}

module.exports = { createPrismaReminderLog };
