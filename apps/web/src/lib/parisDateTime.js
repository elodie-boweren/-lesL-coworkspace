/** Coworking wall clock — same zone as the booking domain (Europe/Paris). */
export const PARIS_TIME_ZONE = 'Europe/Paris';

const parisPartsFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: PARIS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

function parisParts(date) {
  return Object.fromEntries(
    parisPartsFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
}

/**
 * Convert a Europe/Paris wall time to a UTC `Date`.
 * Does not depend on the browser/OS time zone.
 */
export function parisWallTimeToUtcDate(year, month, day, hour, minute, second = 0) {
  // First guess: interpret the wall clock as if it were UTC, then correct by Paris offset.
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

/** Parses `jj/mm/aaaa` (also accepts `-` / `.`). */
export function parseFrDate(date) {
  const match = /^(\d{2})[/.-](\d{2})[/.-](\d{4})$/.exec(String(date ?? '').trim());
  if (!match) return null;
  const [, day, month, year] = match;
  return { year: Number(year), month: Number(month), day: Number(day) };
}

export function frDateToIsoValue(date) {
  const parsed = parseFrDate(date);
  if (!parsed) return '';
  return `${parsed.year}-${String(parsed.month).padStart(2, '0')}-${String(parsed.day).padStart(2, '0')}`;
}

export function isoDateToFr(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return '';
  const [, year, month, day] = match;
  return `${day}/${month}/${year}`;
}

/** Builds an ISO UTC instant from French date + 24h time in Europe/Paris. */
export function toIsoDateTime(date, time) {
  const frDate = parseFrDate(date);
  const timeMatch = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(String(time ?? '').trim());
  if (!frDate || !timeMatch) return null;
  const hour = Number(timeMatch[1]);
  const minute = Number(timeMatch[2]);
  const second = Number(timeMatch[3] ?? '00');
  if (hour > 23 || minute > 59 || second > 59) return null;
  if (frDate.month < 1 || frDate.month > 12 || frDate.day < 1 || frDate.day > 31) return null;

  const parsed = parisWallTimeToUtcDate(
    frDate.year,
    frDate.month,
    frDate.day,
    hour,
    minute,
    second,
  );
  if (Number.isNaN(parsed.getTime())) return null;

  // Reject impossible calendar dates that would roll over (e.g. 31/02).
  const parts = parisParts(parsed);
  if (
    Number(parts.year) !== frDate.year ||
    Number(parts.month) !== frDate.month ||
    Number(parts.day) !== frDate.day ||
    Number(parts.hour) !== hour ||
    Number(parts.minute) !== minute
  ) {
    return null;
  }
  return parsed.toISOString();
}

const parisDisplayFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: PARIS_TIME_ZONE,
  dateStyle: 'medium',
  timeStyle: 'short',
});

export function formatParisDateTime(value) {
  return parisDisplayFormatter.format(new Date(value));
}

export function formatParisSlot(startsAt, endsAt) {
  return `${formatParisDateTime(startsAt)} → ${formatParisDateTime(endsAt)}`;
}

const parisTimeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: PARIS_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatParisTime(value) {
  return parisTimeFormatter.format(new Date(value));
}

/** Short range for the floor plan, e.g. "14:00–15:00". */
export function formatParisTimeRange(startsAt, endsAt) {
  return `${formatParisTime(startsAt)}–${formatParisTime(endsAt)}`;
}
