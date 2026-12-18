const { BookingRules } = require('../../booking/domain/bookingRules');
const { parisParts, parisWallTimeToUtcDate } = require('../../booking/domain/parisTime');

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function addCalendarDays(year, month, day, delta) {
  const utc = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

/** Monday 00:00 Europe/Paris of the week containing `now`, as a Date. */
function parisWeekBounds(now) {
  const parts = parisParts(now);
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const noon = parisWallTimeToUtcDate(year, month, day, 12, 0);
  const wd = WEEKDAY_INDEX[parisParts(noon).weekday];
  const delta = wd === 0 ? -6 : 1 - wd;
  const monday = addCalendarDays(year, month, day, delta);
  const nextMonday = addCalendarDays(monday.year, monday.month, monday.day, 7);
  return {
    from: parisWallTimeToUtcDate(monday.year, monday.month, monday.day, 0, 0),
    to: parisWallTimeToUtcDate(nextMonday.year, nextMonday.month, nextMonday.day, 0, 0),
  };
}

/** UTC midnight for the Paris calendar day of `now` (stable day key for stats ports). */
function parisCalendarDayKey(now) {
  const parts = parisParts(now);
  return new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)));
}

/**
 * GetDashboard — read-only admin KPIs (AD-A03).
 * WeeklyOccupancyRate = confirmed booked hours / (bookable spaces × hours/day × 7).
 */
function createGetDashboard({
  bookingStats,
  catalogStats,
  openingHoursPerDay = (BookingRules.CLOSING_TIME_MINUTES - BookingRules.OPENING_TIME_MINUTES) / 60,
  now = () => new Date(),
}) {
  return async function getDashboard() {
    const current = now();
    const todayKey = parisCalendarDayKey(current);
    const week = parisWeekBounds(current);

    const [todayBookingsCount, bookedHours, bookableSpaces] = await Promise.all([
      bookingStats.countConfirmedStartingOn(todayKey),
      bookingStats.sumConfirmedBookedHoursBetween(week.from, week.to),
      catalogStats.countBookableSpaces(),
    ]);

    const availableHours = bookableSpaces * openingHoursPerDay * 7;
    const weeklyOccupancyRate = availableHours > 0 ? bookedHours / availableHours : 0;

    return {
      todayBookingsCount,
      weeklyOccupancyRate,
      week: {
        from: week.from.toISOString(),
        to: week.to.toISOString(),
      },
    };
  };
}

module.exports = { createGetDashboard, parisWeekBounds, parisCalendarDayKey };
