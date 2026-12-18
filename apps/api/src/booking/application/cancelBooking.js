const { BookingNotFoundError } = require('../domain/errors');
const { BOOKING_CANCELLED, bookingCancelled } = require('../domain/events');
const { notifyInviteesCancelled } = require('./meetingInvitations');

/**
 * CancelBooking — owner or admin cancels a confirmed booking (≥ 1 h before start).
 */
function createCancelBooking({
  bookingRepository,
  inviteeRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
}) {
  return async function cancelBooking({ bookingId, requestedBy } = {}) {
    const booking = await bookingRepository.findById(bookingId);
    if (!booking) throw new BookingNotFoundError();

    booking.cancel({ requestedBy, now: now() });
    await bookingRepository.save(booking);

    const owner = await memberDirectory.findById(booking.memberId);
    const space = await spaceDirectory.findById(booking.spaceId);

    if (owner?.email && space?.name) {
      await eventBus.publish(
        BOOKING_CANCELLED,
        bookingCancelled({
          bookingId: booking.id,
          memberId: booking.memberId,
          email: owner.email,
          firstName: owner.firstName,
          lastName: owner.lastName,
          spaceName: space.name,
          startsAt: booking.timeSlot.start,
          endsAt: booking.timeSlot.end,
        }),
      );
    }

    await notifyInviteesCancelled({
      inviteeRepository,
      memberDirectory,
      eventBus,
      booking,
      organizer: owner,
      space,
    });

    return booking;
  };
}

module.exports = { createCancelBooking };
