/**
 * In-memory BookingRepository (tests).
 * Mimics persistence: a booking is only stored after save().
 */
function createInMemoryBookingRepository(initialBookings = []) {
  /** @type {Map<string, import('../domain/booking').Booking>} */
  const rows = new Map();

  for (const booking of initialBookings) {
    rows.set(booking.id, booking);
  }

  return {
    async findById(id) {
      return rows.get(id) ?? null;
    },

    async save(booking) {
      rows.set(booking.id, booking);
      return booking;
    },

    /** Active bookings for the same space or the same member (availability check). */
    async findActiveForAvailability({ memberId, spaceId }) {
      return [...rows.values()].filter(
        (b) => b.isActive() && (b.spaceId === spaceId || b.memberId === memberId),
      );
    },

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

    /** Test helper */
    all() {
      return [...rows.values()];
    },
  };
}

module.exports = { createInMemoryBookingRepository };
