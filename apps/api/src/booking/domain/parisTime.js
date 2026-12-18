const { BookingRules } = require('./bookingRules');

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

module.exports = { parisParts, parisWallTimeToUtcDate };
