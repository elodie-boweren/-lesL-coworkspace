const { BOOKING_CANCELLED, bookingCancelled } = require('../domain/events');
const { notifyInviteesCancelled } = require('./meetingInvitations');

/**
 * Cancel all confirmed future bookings for a member (account deactivation).
 * Does not cancel past or already-started bookings.
 */
function createCancelFutureBookingsForMember({
  bookingRepository,
  inviteeRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
  logger = console,
}) {
  return async function cancelFutureBookingsForMember({ memberId } = {}) {
    if (!memberId) return { cancelledCount: 0 };

    const owner = await memberDirectory.findById(memberId);
    const bookings = await bookingRepository.findByMemberId(memberId);
    const instant = now();
    let cancelledCount = 0;

    for (const booking of bookings) {
      if (!booking.isActive()) continue;
      if (booking.timeSlot.start.getTime() <= instant.getTime()) continue;

      booking.forceCancel();
      await bookingRepository.save(booking);
      cancelledCount += 1;

      const space = await spaceDirectory.findById(booking.spaceId);
      if (owner?.email && space?.name) {
        try {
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
        } catch (err) {
          logger.error?.({ err }, 'BookingCancelled handlers failed after deactivation');
        }
      }

      try {
        await notifyInviteesCancelled({
          inviteeRepository,
          memberDirectory,
          eventBus,
          booking,
          organizer: owner,
          space,
        });
      } catch (err) {
        logger.error?.({ err }, 'Meeting invitation cancel handlers failed after deactivation');
      }
    }

    return { cancelledCount };
  };
}

module.exports = { createCancelFutureBookingsForMember };
