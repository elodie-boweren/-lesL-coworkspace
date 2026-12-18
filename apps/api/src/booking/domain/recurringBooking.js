const { BookingRules } = require('./bookingRules');
const { EventVisibility } = require('./eventVisibility');
const { RecurrenceFrequency } = require('./recurrenceFrequency');
const { RecurrenceRule } = require('./recurrenceRule');
const { TimeSlot } = require('./timeSlot');
const {
  InvalidEventVisibilityError,
  InvalidRecurrenceRuleError,
  RecurrenceHorizonExceededError,
} = require('./errors');
const { parisWallTimeToUtcDate } = require('./parisTime');

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIsoDate(isoDate, label) {
  const match = ISO_DATE.exec(String(isoDate ?? ''));
  if (!match) {
    throw new InvalidRecurrenceRuleError(`Date ${label} invalide (attendu aaaa-mm-jj).`);
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    iso: match[0],
  };
}

function addCalendarDays(year, month, day, delta) {
  const utc = new Date(Date.UTC(year, month - 1, day + delta));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

function addCalendarMonths(year, month, day, months) {
  const utc = new Date(Date.UTC(year, month - 1 + months, day));
  return {
    year: utc.getUTCFullYear(),
    month: utc.getUTCMonth() + 1,
    day: utc.getUTCDate(),
  };
}

function compareYmd(a, b) {
  if (a.year !== b.year) return a.year - b.year;
  if (a.month !== b.month) return a.month - b.month;
  return a.day - b.day;
}

function toIsoDate({ year, month, day }) {
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** ISO weekday: 1 = Monday … 7 = Sunday (UTC calendar day). */
function isoWeekday({ year, month, day }) {
  const js = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return js === 0 ? 7 : js;
}

/**
 * Aggregate root for a recurring series.
 * Generates occurrence TimeSlots; conflict soft-skip (BK-09) is applied by the use case
 * via AvailabilityPolicy — not here.
 */
class RecurringBooking {
  constructor({
    id,
    memberId,
    spaceId,
    recurrenceRule,
    startDate,
    endDate,
    visibility = EventVisibility.PUBLIC,
    title = null,
  }) {
    this.id = id;
    this.memberId = memberId;
    this.spaceId = spaceId;
    this.recurrenceRule = recurrenceRule;
    this.startDate = startDate;
    this.endDate = endDate;
    this.visibility = visibility;
    this.title = title;
  }

  /**
   * Creates a series within the J2 horizon (≤ MAX_RECURRENCE_MONTHS).
   * @param {{ id: string, memberId: string, spaceId: string, frequency: string, weekday?: number|null, slotStart: string, slotEnd: string, startDate: string, endDate: string, visibility?: string, title?: string|null }} props
   */
  static create({
    id,
    memberId,
    spaceId,
    frequency,
    weekday = null,
    slotStart,
    slotEnd,
    startDate,
    endDate,
    visibility = EventVisibility.PUBLIC,
    title = null,
  }) {
    if (!Object.values(EventVisibility).includes(visibility)) {
      throw new InvalidEventVisibilityError();
    }

    const start = parseIsoDate(startDate, 'de début');
    const end = parseIsoDate(endDate, 'de fin');
    if (compareYmd(end, start) < 0) {
      throw new InvalidRecurrenceRuleError(
        'La date de fin doit être postérieure ou égale à la date de début.',
      );
    }

    const maxEnd = addCalendarMonths(
      start.year,
      start.month,
      start.day,
      BookingRules.MAX_RECURRENCE_MONTHS,
    );
    if (compareYmd(end, maxEnd) > 0) {
      throw new RecurrenceHorizonExceededError();
    }

    const recurrenceRule = RecurrenceRule.create({
      frequency,
      weekday,
      slotStart,
      slotEnd,
    });

    const trimmedTitle = typeof title === 'string' ? title.trim() : '';

    return new RecurringBooking({
      id,
      memberId,
      spaceId,
      recurrenceRule,
      startDate: start.iso,
      endDate: end.iso,
      visibility,
      title: trimmedTitle || null,
    });
  }

  /**
   * Occurrence calendar dates (inclusive) for this series rule.
   * @returns {string[]} ISO dates aaaa-mm-jj
   */
  occurrenceDates() {
    const start = parseIsoDate(this.startDate, 'de début');
    const end = parseIsoDate(this.endDate, 'de fin');
    const dates = [];

    if (this.recurrenceRule.frequency === RecurrenceFrequency.WEEKLY) {
      let cursor = { ...start };
      const delta = (this.recurrenceRule.weekday - isoWeekday(cursor) + 7) % 7;
      cursor = addCalendarDays(cursor.year, cursor.month, cursor.day, delta);
      while (compareYmd(cursor, end) <= 0) {
        dates.push(toIsoDate(cursor));
        cursor = addCalendarDays(cursor.year, cursor.month, cursor.day, 7);
      }
      return dates;
    }

    if (this.recurrenceRule.frequency === RecurrenceFrequency.DAILY) {
      let cursor = { ...start };
      while (compareYmd(cursor, end) <= 0) {
        dates.push(toIsoDate(cursor));
        cursor = addCalendarDays(cursor.year, cursor.month, cursor.day, 1);
      }
      return dates;
    }

    // MONTHLY: same day-of-month when it exists; skip months where the day overflows.
    for (let monthsAhead = 0; ; monthsAhead += 1) {
      const expectedMonthIndex = start.month - 1 + monthsAhead;
      const expectedYear = start.year + Math.floor(expectedMonthIndex / 12);
      const expectedMonth = (expectedMonthIndex % 12) + 1;
      const cursor = addCalendarMonths(start.year, start.month, start.day, monthsAhead);
      if (cursor.year !== expectedYear || cursor.month !== expectedMonth || cursor.day !== start.day) {
        continue;
      }
      if (compareYmd(cursor, end) > 0) break;
      dates.push(toIsoDate(cursor));
    }
    return dates;
  }

  /**
   * Builds a TimeSlot for each occurrence (BK-01 / BK-10 via TimeSlot.create).
   * @returns {{ date: string, timeSlot: import('./timeSlot').TimeSlot }[]}
   */
  generateOccurrences() {
    const startParts = this.recurrenceRule.slotStartParts();
    const endParts = this.recurrenceRule.slotEndParts();

    return this.occurrenceDates().map((date) => {
      const [year, month, day] = date.split('-').map(Number);
      const timeSlot = TimeSlot.create({
        start: parisWallTimeToUtcDate(year, month, day, startParts.hour, startParts.minute),
        end: parisWallTimeToUtcDate(year, month, day, endParts.hour, endParts.minute),
      });
      return { date, timeSlot };
    });
  }
}

module.exports = { RecurringBooking };
