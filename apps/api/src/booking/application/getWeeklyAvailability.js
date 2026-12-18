const { InvalidWeekStartError, SpaceNotFoundError } = require('../domain/errors');
const { parisParts, parisWallTimeToUtcDate } = require('../domain/parisTime');

function parseIsoDate(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function addCalendarDays(year, month, day, delta) {
  const utc = Date.UTC(year, month - 1, day + delta);
  const d = new Date(utc);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

function formatIsoDate({ year, month, day }) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function isParisMonday(year, month, day) {
  const noon = parisWallTimeToUtcDate(year, month, day, 12, 0, 0);
  return parisParts(noon).weekday === 'Mon';
}

/**
 * GetWeeklyAvailability — privacy-safe week grid for one space (Mon–Sat Europe/Paris).
 * Read model only: BUSY (others) / MINE (caller), no member identity.
 */
function createGetWeeklyAvailability({ bookingRepository, spaceDirectory }) {
  return async function getWeeklyAvailability({ spaceId, weekStart, memberId } = {}) {
    const space = await spaceDirectory.findById(spaceId);
    if (!space || space.isArchived) throw new SpaceNotFoundError();

    const monday = parseIsoDate(weekStart);
    if (!monday || !isParisMonday(monday.year, monday.month, monday.day)) {
      throw new InvalidWeekStartError();
    }

    const saturday = addCalendarDays(monday.year, monday.month, monday.day, 5);
    const sunday = addCalendarDays(monday.year, monday.month, monday.day, 6);

    const from = parisWallTimeToUtcDate(monday.year, monday.month, monday.day, 0, 0, 0);
    const to = parisWallTimeToUtcDate(sunday.year, sunday.month, sunday.day, 0, 0, 0);

    const bookings = await bookingRepository.findConfirmedOverlappingRange({
      from,
      to,
      spaceId,
    });

    const slots = bookings
      .filter((booking) => booking.spaceId === spaceId)
      .map((booking) => ({
        startsAt: booking.timeSlot.start,
        endsAt: booking.timeSlot.end,
        kind: booking.memberId === memberId ? 'MINE' : 'BUSY',
      }))
      .sort((a, b) => a.startsAt - b.startsAt);

    return {
      spaceId,
      weekStart: formatIsoDate(monday),
      weekEnd: formatIsoDate(saturday),
      slots,
    };
  };
}

module.exports = { createGetWeeklyAvailability, parisWallTimeToUtcDate };
