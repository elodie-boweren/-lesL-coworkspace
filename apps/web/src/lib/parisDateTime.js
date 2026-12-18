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

/**
 * Accepts flexible 24h inputs and returns `HH:mm`, or null if invalid.
 * Examples: "9", "9:00", "9h", "9h30", "930", "09:00".
 */
export function normalizeTimeInput(raw) {
  let s = String(raw ?? '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/h/, ':')
    .replace(/\./g, ':')
    .replace(/:$/, '');
  if (!s) return null;

  // Keep HH:mm:ss from native pickers / paste, then drop seconds.
  const withSeconds = /^(\d{1,2}):(\d{1,2}):(\d{1,2})$/.exec(s);
  if (withSeconds) {
    s = `${withSeconds[1]}:${withSeconds[2]}`;
  }

  let hour;
  let minute = 0;

  const withColon = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (withColon) {
    hour = Number(withColon[1]);
    minute = Number(withColon[2]);
  } else if (/^\d{1,2}$/.test(s)) {
    hour = Number(s);
  } else if (/^\d{3}$/.test(s)) {
    hour = Number(s.slice(0, 1));
    minute = Number(s.slice(1));
  } else if (/^\d{4}$/.test(s)) {
    hour = Number(s.slice(0, 2));
    minute = Number(s.slice(2));
  } else {
    return null;
  }

  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  if (hour > 23 || minute > 59) return null;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Builds an ISO UTC instant from French date + 24h time in Europe/Paris. */
export function toIsoDateTime(date, time) {
  const frDate = parseFrDate(date);
  const normalizedTime = normalizeTimeInput(time);
  if (!frDate || !normalizedTime) return null;
  const [hourStr, minuteStr] = normalizedTime.split(':');
  const hour = Number(hourStr);
  const minute = Number(minuteStr);
  if (frDate.month < 1 || frDate.month > 12 || frDate.day < 1 || frDate.day > 31) return null;

  const parsed = parisWallTimeToUtcDate(frDate.year, frDate.month, frDate.day, hour, minute);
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

/** Paris wall date as `jj/mm/aaaa` from a stored UTC instant. */
export function isoInstantToFrDate(value) {
  const parts = parisParts(new Date(value));
  return `${parts.day}/${parts.month}/${parts.year}`;
}

/** Paris wall time as `HH:mm` from a stored UTC instant. */
export function isoInstantToParisTime(value) {
  const parts = parisParts(new Date(value));
  return `${parts.hour}:${parts.minute}`;
}

function formatIsoDateParts(year, month, day) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addCalendarDays(year, month, day, delta) {
  const utc = Date.UTC(year, month - 1, day + delta);
  const d = new Date(utc);
  return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
}

const parisWeekdayFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: PARIS_TIME_ZONE,
  weekday: 'short',
});

const WEEKDAY_INDEX = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

/** Monday (Europe/Paris) of the week containing `value`, as `YYYY-MM-DD`. */
export function startOfParisWeek(value = new Date()) {
  const parts = parisParts(new Date(value));
  const year = Number(parts.year);
  const month = Number(parts.month);
  const day = Number(parts.day);
  const noon = parisWallTimeToUtcDate(year, month, day, 12, 0);
  const wd = WEEKDAY_INDEX[parisWeekdayFormatter.format(noon)];
  const delta = wd === 0 ? -6 : 1 - wd;
  const monday = addCalendarDays(year, month, day, delta);
  return formatIsoDateParts(monday.year, monday.month, monday.day);
}

/** Add calendar days to an ISO `YYYY-MM-DD` date (calendar math, not TZ). */
export function addDaysIso(isoDate, delta) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return '';
  const next = addCalendarDays(Number(match[1]), Number(match[2]), Number(match[3]), delta);
  return formatIsoDateParts(next.year, next.month, next.day);
}

const weekRangeFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: PARIS_TIME_ZONE,
  day: 'numeric',
  month: 'short',
});

function isoDateToNoonUtc(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return parisWallTimeToUtcDate(year, month, day, 12, 0);
}

/** e.g. "Semaine du 23 au 28 nov." */
export function formatParisWeekLabel(weekStartIso) {
  const endIso = addDaysIso(weekStartIso, 5);
  const start = weekRangeFormatter.format(isoDateToNoonUtc(weekStartIso));
  const end = weekRangeFormatter.format(isoDateToNoonUtc(endIso));
  return `Semaine du ${start} au ${end}`;
}

/** Paris day header, e.g. "Lun 23". */
export function formatParisDayHeader(isoDate) {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: PARIS_TIME_ZONE,
    weekday: 'short',
    day: 'numeric',
  }).format(isoDateToNoonUtc(isoDate));
}

/** ISO weekday 1=Monday … 7=Sunday for an ISO `YYYY-MM-DD` (calendar day). */
export function isoWeekdayFromIsoDate(isoDate) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate ?? ''));
  if (!match) return null;
  const js = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))).getUTCDay();
  return js === 0 ? 7 : js;
}

const WEEKDAY_LABELS_FR = {
  1: 'lundis',
  2: 'mardis',
  3: 'mercredis',
  4: 'jeudis',
  5: 'vendredis',
  6: 'samedis',
  7: 'dimanches',
};

/** e.g. "tous les mardis" from ISO weekday. */
export function weeklyRecurrenceLabel(isoWeekday) {
  const label = WEEKDAY_LABELS_FR[isoWeekday];
  return label ? `tous les ${label}` : 'toutes les semaines';
}
