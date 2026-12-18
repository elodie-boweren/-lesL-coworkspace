/**
 * In-memory BookingRepository (tests).
 * Mimics persistence: a booking is only stored after save().
 */
function createInMemoryBookingRepository(initialBookings = []) {
  /** @type {Map<string, import('../domain/booking').Booking>} */
  const rows = new Map();
  /** @type {Map<string, import('../domain/recurringBooking').RecurringBooking>} */
  const recurringRows = new Map();

  for (const booking of initialBookings) {
    rows.set(booking.id, booking);
  }

  async function findActiveForAvailability({ memberId, spaceId }) {
    return [...rows.values()].filter(
      (b) => b.isActive() && (b.spaceId === spaceId || b.memberId === memberId),
    );
  }

  return {
    async findById(id) {
      return rows.get(id) ?? null;
    },

    async save(booking) {
      rows.set(booking.id, booking);
      return booking;
    },

    async saveRecurring(recurring) {
      recurringRows.set(recurring.id, recurring);
      return recurring;
    },

    /** Active bookings for the same space or the same member (availability check). */
    findActiveForAvailability,

    /** Alias used by BookRecurringSlot acceptance stubs. */
    findActiveForMemberOrSpace: findActiveForAvailability,

    async findByMemberId(memberId) {
      return [...rows.values()].filter((b) => b.memberId === memberId);
    },

    async findConfirmedOverlappingRange({ from, to, spaceId }) {
      return [...rows.values()].filter(
        (b) =>
          b.isActive() &&
          (!spaceId || b.spaceId === spaceId) &&
          b.timeSlot.start < to &&
          b.timeSlot.end > from,
      );
    },

    async findConfirmedStartingBetween(from, to) {
      return [...rows.values()].filter(
        (b) => b.isActive() && b.timeSlot.start >= from && b.timeSlot.start < to,
      );
    },

    /** Test helper */
    all() {
      return [...rows.values()];
    },

    allRecurring() {
      return [...recurringRows.values()];
    },
  };
}

module.exports = { createInMemoryBookingRepository };
