const { SlotAlreadyBookedError, MemberAlreadyBookedError } = require('./errors');

/**
 * Domain service: checks a booking against other bookings.
 * Pure: the caller (application layer) loads the relevant bookings through the repository.
 * PostgreSQL exclusion constraints remain the safety net for concurrent requests.
 */
const AvailabilityPolicy = Object.freeze({
  /**
   * @param {import('./booking').Booking} candidate        booking being created or rescheduled
   * @param {import('./booking').Booking[]} existingBookings bookings of the same space or member
   */
  assertAvailable(candidate, existingBookings) {
    const conflicts = existingBookings.filter(
      (other) =>
        other.id !== candidate.id && // BK-08: ignore itself when rescheduling
        other.isActive() &&
        other.timeSlot.overlaps(candidate.timeSlot),
    );

    // BK-03: two active bookings of the same space cannot overlap
    if (conflicts.some((other) => other.spaceId === candidate.spaceId)) {
      throw new SlotAlreadyBookedError();
    }
    // BK-11: a member cannot hold two overlapping active bookings
    if (conflicts.some((other) => other.memberId === candidate.memberId)) {
      throw new MemberAlreadyBookedError();
    }
  },
});

module.exports = { AvailabilityPolicy };
