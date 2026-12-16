/**
 * ListMyBookings — return the authenticated member's bookings (own only).
 */
function createListMyBookings({ bookingRepository, spaceDirectory }) {
  return async function listMyBookings({ memberId } = {}) {
    const bookings = await bookingRepository.findByMemberId(memberId);
    const items = [];

    for (const booking of bookings) {
      const space = spaceDirectory ? await spaceDirectory.findById(booking.spaceId) : null;
      items.push({
        id: booking.id,
        memberId: booking.memberId,
        spaceId: booking.spaceId,
        spaceName: space?.name ?? null,
        startsAt: booking.timeSlot.start,
        endsAt: booking.timeSlot.end,
        status: booking.status,
        visibility: booking.visibility,
        title: booking.title,
      });
    }

    return items;
  };
}

module.exports = { createListMyBookings };
