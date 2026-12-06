const { BookingRules } = require('./bookingRules');
const {
  InvalidTimeSlotError,
  InvalidBookingDurationError,
  OutsideOpeningHoursError,
} = require('./errors');

const MS_PER_MINUTE = 60_000;

// Opening hours are expressed in Paris local time, whatever the server time zone (Docker runs in UTC).
const localFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: BookingRules.TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/** Local calendar day and time of day (in seconds) of an instant. */
function toLocal(date) {
  const parts = Object.fromEntries(
    localFormatter.formatToParts(date).map((part) => [part.type, part.value]),
  );
  return {
    day: `${parts.year}-${parts.month}-${parts.day}`,
    secondsOfDay: Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second),
  };
}

function toValidDate(value) {
  // new Date(null) would silently give 1970-01-01
  if (value === null || value === undefined) throw new InvalidTimeSlotError();
  const date = new Date(value instanceof Date ? value.getTime() : value);
  if (Number.isNaN(date.getTime())) throw new InvalidTimeSlotError();
  return date;
}

/** Immutable half-open interval [start, end[ (same semantics as tstzrange '[)' in PostgreSQL). */
class TimeSlot {
  /** Rebuilds a slot (e.g. from storage): only checks BK-01. */
  constructor({ start, end }) {
    this.start = toValidDate(start);
    this.end = toValidDate(end);
    // BK-01: a time slot ends strictly after it starts
    if (this.end <= this.start) {
      throw new InvalidTimeSlotError('La fin du créneau doit être postérieure à son début.');
    }
    Object.freeze(this);
  }

  /** Factory for a slot requested by a member: BK-01, duration limits and BK-10 (opening hours). */
  static create({ start, end }) {
    const slot = new TimeSlot({ start, end });

    const minutes = slot.durationInMinutes();
    if (
      minutes < BookingRules.MIN_DURATION_MINUTES ||
      minutes > BookingRules.MAX_DURATION_MINUTES
    ) {
      throw new InvalidBookingDurationError();
    }

    const localStart = toLocal(slot.start);
    const localEnd = toLocal(slot.end);
    const isSameDay = localStart.day === localEnd.day;
    const opensAt = BookingRules.OPENING_TIME_MINUTES * 60;
    const closesAt = BookingRules.CLOSING_TIME_MINUTES * 60;
    if (!isSameDay || localStart.secondsOfDay < opensAt || localEnd.secondsOfDay > closesAt) {
      throw new OutsideOpeningHoursError();
    }

    return slot;
  }

  durationInMinutes() {
    return (this.end.getTime() - this.start.getTime()) / MS_PER_MINUTE;
  }

  /** Two slots overlap when they share at least one instant; back-to-back slots do not. */
  overlaps(other) {
    return this.start < other.end && other.start < this.end;
  }

  equals(other) {
    return (
      other instanceof TimeSlot &&
      this.start.getTime() === other.start.getTime() &&
      this.end.getTime() === other.end.getTime()
    );
  }
}

module.exports = { TimeSlot };
