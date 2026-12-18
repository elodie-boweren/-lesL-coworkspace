const { TimeSlot } = require('../domain/timeSlot');
const { AvailabilityPolicy } = require('../domain/availabilityPolicy');
const {
  BookingNotFoundError,
  SpaceNotFoundError,
  SpaceNotBookableError,
} = require('../domain/errors');
const { BOOKING_RESCHEDULED, bookingRescheduled } = require('../domain/events');
const { notifyInviteesRescheduled } = require('./meetingInvitations');

/**
 * RescheduleBooking — move a booking to a new slot (and optionally another space).
 */
function createRescheduleBooking({
  bookingRepository,
  inviteeRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
}) {
  return async function rescheduleBooking({
    bookingId,
    requestedBy,
    startsAt,
    endsAt,
    spaceId,
  } = {}) {
    const booking = await bookingRepository.findById(bookingId);
    if (!booking) throw new BookingNotFoundError();

    const nextSpaceId = spaceId ?? booking.spaceId;
    const space = await spaceDirectory.findById(nextSpaceId);
    if (!space) throw new SpaceNotFoundError();
    if (space.isArchived) throw new SpaceNotBookableError();

    const timeSlot = TimeSlot.create({ start: startsAt, end: endsAt });
    const { previousTimeSlot } = booking.reschedule({
      timeSlot,
      spaceId: nextSpaceId,
      requestedBy,
      now: now(),
    });

    const existing = await bookingRepository.findActiveForAvailability({
      memberId: booking.memberId,
      spaceId: booking.spaceId,
    });
    AvailabilityPolicy.assertAvailable(booking, existing);

    await bookingRepository.save(booking);

    const owner = await memberDirectory.findById(booking.memberId);
    if (owner?.email) {
      await eventBus.publish(
        BOOKING_RESCHEDULED,
        bookingRescheduled({
          bookingId: booking.id,
          memberId: booking.memberId,
          email: owner.email,
          firstName: owner.firstName,
          lastName: owner.lastName,
          spaceName: space.name,
          startsAt: booking.timeSlot.start,
          endsAt: booking.timeSlot.end,
          previousStartsAt: previousTimeSlot.start,
          previousEndsAt: previousTimeSlot.end,
        }),
      );
    }

    await notifyInviteesRescheduled({
      inviteeRepository,
      memberDirectory,
      eventBus,
      booking,
      organizer: owner,
      space,
      previousTimeSlot,
    });

    return booking;
  };
}

module.exports = { createRescheduleBooking };
