/**
 * In-memory BookingInviteeRepository (tests).
 */
function createInMemoryBookingInviteeRepository() {
  /** @type {Map<string, Set<string>>} */
  const rows = new Map();

  return {
    async findMemberIds(bookingId) {
      return [...(rows.get(bookingId) ?? [])];
    },

    async add(bookingId, memberIds) {
      const set = rows.get(bookingId) ?? new Set();
      for (const memberId of memberIds) {
        set.add(memberId);
      }
      rows.set(bookingId, set);
    },
  };
}

module.exports = { createInMemoryBookingInviteeRepository };
