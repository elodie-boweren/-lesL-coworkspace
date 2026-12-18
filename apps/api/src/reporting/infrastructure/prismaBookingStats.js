const { BookingStatus } = require('../../booking/domain/bookingStatus');
const { parisWallTimeToUtcDate } = require('../../booking/domain/parisTime');

const MS_PER_HOUR = 60 * 60 * 1000;

function addCalendarDays(year, month, day, delta) {
  const utc = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/** Read-only booking stats for the admin dashboard. */
function createPrismaBookingStats(prisma) {
  return {
    /**
     * @param {Date} day UTC midnight of a Paris calendar day (YYYY-MM-DD as UTC)
     */
    async countConfirmedStartingOn(day) {
      const year = day.getUTCFullYear();
      const month = day.getUTCMonth() + 1;
      const dayOfMonth = day.getUTCDate();
      const from = parisWallTimeToUtcDate(year, month, dayOfMonth, 0, 0);
      const next = addCalendarDays(year, month, dayOfMonth, 1);
      const to = parisWallTimeToUtcDate(next.year, next.month, next.day, 0, 0);

      return prisma.booking.count({
        where: {
          status: BookingStatus.CONFIRMED,
          startsAt: { gte: from, lt: to },
        },
      });
    },

    async sumConfirmedBookedHoursBetween(from, to) {
      const rows = await prisma.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          startsAt: { gte: from, lt: to },
        },
        select: { startsAt: true, endsAt: true },
      });
      return rows.reduce(
        (sum, row) => sum + (row.endsAt.getTime() - row.startsAt.getTime()) / MS_PER_HOUR,
        0,
      );
    },
  };
}

module.exports = { createPrismaBookingStats };
