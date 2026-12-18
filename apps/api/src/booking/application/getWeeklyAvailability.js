const { BookingRules } = require('../domain/bookingRules');
const { InvalidWeekStartError, SpaceNotFoundError } = require('../domain/errors');

const parisPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: BookingRules.TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  weekday: 'short',
  hourCycle: 'h23',
});

function parisParts(date) {
  return Object.fromEntries(
    parisPartsFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
}

/** Convert a Europe/Paris wall clock to a UTC Date. */
function parisWallTimeToUtcDate(year, month, day, hour = 0, minute = 0, second = 0) {
  let utcMs = Date.UTC(year, month - 1, day, hour, minute, second);
  for (let i = 0; i < 2; i += 1) {
    const parts = parisParts(new Date(utcMs));
    const asParisMs = Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
      Number(parts.second),
    );
    const wantedMs = Date.UTC(year, month - 1, day, hour, minute, second);
    utcMs += wantedMs - asParisMs;
  }
  return new Date(utcMs);
}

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
