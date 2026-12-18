import {
  addDaysIso,
  formatParisTime,
  isoDateToFr,
  isoInstantToParisTime,
  parisWallTimeToUtcDate,
} from '../../lib/parisDateTime.js';

const OPEN_HOUR = 9;
const CLOSE_HOUR = 19;
const MIN_GAP_MS = 15 * 60 * 1000;

function parisDayParts(date) {
  const fr = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const parts = Object.fromEntries(fr.map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    iso: `${parts.year}-${parts.month}-${parts.day}`,
  };
}

function dayWindow(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return {
    start: parisWallTimeToUtcDate(year, month, day, OPEN_HOUR, 0),
    end: parisWallTimeToUtcDate(year, month, day, CLOSE_HOUR, 0),
  };
}

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function freeGapsForDay({ dayIso, busySlots, now }) {
  const { start: dayStart, end: dayEnd } = dayWindow(dayIso);
  const todayIso = parisDayParts(now).iso;
  let cursor = dayStart.getTime();
  if (dayIso === todayIso) {
    cursor = Math.max(cursor, now.getTime());
  }
  if (cursor >= dayEnd.getTime()) return [];

  const busy = busySlots
    .map((slot) => ({
      start: new Date(slot.startsAt).getTime(),
      end: new Date(slot.endsAt).getTime(),
    }))
    .filter((slot) => overlaps(slot.start, slot.end, dayStart.getTime(), dayEnd.getTime()))
    .map((slot) => ({
      start: Math.max(slot.start, dayStart.getTime()),
      end: Math.min(slot.end, dayEnd.getTime()),
    }))
    .sort((a, b) => a.start - b.start);

  const gaps = [];
  for (const slot of busy) {
    if (slot.start > cursor + MIN_GAP_MS - 1) {
      gaps.push({ start: new Date(cursor), end: new Date(slot.start) });
    }
    cursor = Math.max(cursor, slot.end);
  }
  if (dayEnd.getTime() > cursor + MIN_GAP_MS - 1) {
    gaps.push({ start: new Date(cursor), end: dayEnd });
  }
  return gaps.filter((gap) => gap.end - gap.start >= MIN_GAP_MS);
}

function dayLabel(dayIso, todayIso) {
  if (dayIso === todayIso) return "aujourd'hui";
  if (dayIso === addDaysIso(todayIso, 1)) return 'demain';
  return isoDateToFr(dayIso);
}

/**
 * Next free gaps for today/tomorrow (Europe/Paris, 09:00–19:00), from busy week slots.
 * @returns {{ dayIso: string, startsAt: Date, endsAt: Date, label: string, dateFr: string, start: string, end: string }[]}
 */
export function nextFreeSlots({ busySlots = [], now = new Date(), limit = 2 } = {}) {
  const today = parisDayParts(now);
  const days = [today.iso, addDaysIso(today.iso, 1)];
  const results = [];

  for (const dayIso of days) {
    for (const gap of freeGapsForDay({ dayIso, busySlots, now })) {
      results.push({
        dayIso,
        startsAt: gap.start,
        endsAt: gap.end,
        label: `${dayLabel(dayIso, today.iso)} · ${formatParisTime(gap.start)} à ${formatParisTime(gap.end)}`,
        dateFr: isoDateToFr(dayIso),
        start: isoInstantToParisTime(gap.start),
        end: isoInstantToParisTime(gap.end),
      });
      if (results.length >= limit) return results;
    }
  }
  return results;
}
