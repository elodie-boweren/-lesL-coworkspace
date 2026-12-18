const { randomUUID } = require('node:crypto');
const { Booking } = require('../domain/booking');
const { TimeSlot } = require('../domain/timeSlot');
const { AvailabilityPolicy } = require('../domain/availabilityPolicy');
const { AccountStatus } = require('../../identity/domain/accountStatus');
const {
  MemberCannotBookError,
  SpaceNotBookableError,
  SpaceNotFoundError,
} = require('../domain/errors');
const { BOOKING_CONFIRMED, bookingConfirmed } = require('../domain/events');
const {
  normalizeInviteeIds,
  assertMeetingRoom,
  resolveInvitees,
  persistAndNotifyInvitations,
} = require('./meetingInvitations');

/**
 * BookSpace — create a confirmed booking for an active member on a bookable space.
 */
function createBookSpace({
  bookingRepository,
  inviteeRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
  idGenerator = () => randomUUID(),
}) {
  return async function bookSpace({
    memberId,
    spaceId,
    startsAt,
    endsAt,
    visibility,
    title,
    inviteeIds,
  } = {}) {
    const member = await memberDirectory.findById(memberId);
    if (!member || member.accountStatus !== AccountStatus.ACTIVE) {
      throw new MemberCannotBookError();
    }

    const space = await spaceDirectory.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();
    if (space.isArchived) throw new SpaceNotBookableError();

    const requestedInviteeIds = normalizeInviteeIds(inviteeIds);
    let invitees = [];
    if (requestedInviteeIds.length > 0) {
      assertMeetingRoom(space);
      invitees = await resolveInvitees({
        inviteeIds: requestedInviteeIds,
        organizerId: memberId,
        memberDirectory,
      });
    }

    const timeSlot = TimeSlot.create({ start: startsAt, end: endsAt });
    const booking = Booking.book({
      id: idGenerator(),
      memberId,
      spaceId,
      timeSlot,
      now: now(),
      visibility,
      title,
    });

    const existing = await bookingRepository.findActiveForAvailability({ memberId, spaceId });
    AvailabilityPolicy.assertAvailable(booking, existing);

    await bookingRepository.save(booking);

    await eventBus.publish(
      BOOKING_CONFIRMED,
      bookingConfirmed({
        bookingId: booking.id,
        memberId: booking.memberId,
        email: member.email,
        firstName: member.firstName,
        lastName: member.lastName,
        spaceName: space.name,
        startsAt: booking.timeSlot.start,
        endsAt: booking.timeSlot.end,
      }),
    );

    if (invitees.length > 0 && inviteeRepository) {
      await persistAndNotifyInvitations({
        inviteeRepository,
        eventBus,
        booking,
        organizer: member,
        space,
        invitees,
      });
    }

    return booking;
  };
}

module.exports = { createBookSpace };
