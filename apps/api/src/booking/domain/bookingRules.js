/**
 * Client-validated booking parameters (see docs/DOMAIN.md §6).
 * Centralised so that a policy change touches a single file.
 */
const BookingRules = Object.freeze({
  TIME_ZONE: 'Europe/Paris',
  OPENING_TIME_MINUTES: 9 * 60,
  CLOSING_TIME_MINUTES: 19 * 60,
  MIN_DURATION_MINUTES: 15,
  MAX_DURATION_MINUTES: 4 * 60,
  MODIFICATION_DEADLINE_MINUTES: 60,
  /** BK-09 / J2: recurring series cannot stretch beyond this many calendar months. */
  MAX_RECURRENCE_MONTHS: 3,
});

module.exports = { BookingRules };
