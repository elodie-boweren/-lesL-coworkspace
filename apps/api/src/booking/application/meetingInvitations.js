const { AccountStatus } = require('../../identity/domain/accountStatus');
const {
  BookingNotFoundError,
  BookingNotOwnedError,
  BookingAlreadyCancelledError,
  BookingAlreadyEndedError,
  InvitationsOnlyForMeetingRoomsError,
  InvalidInviteeError,
} = require('../domain/errors');
const {
  MEETING_INVITATION_SENT,
  MEETING_INVITATION_CANCELLED,
  MEETING_INVITATION_RESCHEDULED,
  meetingInvitationSent,
  meetingInvitationCancelled,
  meetingInvitationRescheduled,
} = require('../domain/events');

const MAX_INVITEES = 20;

function normalizeInviteeIds(inviteeIds) {
  if (inviteeIds == null) return [];
  if (!Array.isArray(inviteeIds)) {
    throw new InvalidInviteeError('La liste des invités est invalide.');
  }
  const unique = [...new Set(inviteeIds.filter((id) => typeof id === 'string' && id))];
  if (unique.length > MAX_INVITEES) {
    throw new InvalidInviteeError(`Vous pouvez inviter au plus ${MAX_INVITEES} collègues.`);
  }
  return unique;
}

function assertMeetingRoom(space) {
  if (space?.spaceType !== 'MEETING_ROOM') {
    throw new InvitationsOnlyForMeetingRoomsError();
  }
}

/**
 * Resolves invitee ids to active members. Throws if any id is invalid.
 */
async function resolveInvitees({ inviteeIds, organizerId, memberDirectory }) {
  const ids = normalizeInviteeIds(inviteeIds);
  const invitees = [];

  for (const id of ids) {
    if (id === organizerId) {
      throw new InvalidInviteeError('Vous ne pouvez pas vous inviter vous-même.');
    }
    const member = await memberDirectory.findById(id);
    if (!member || member.accountStatus !== AccountStatus.ACTIVE || !member.email) {
      throw new InvalidInviteeError();
    }
    invitees.push(member);
  }

  return invitees;
}

async function loadInviteeRecipients({ inviteeRepository, memberDirectory, bookingId }) {
  if (!inviteeRepository) return [];
  const memberIds = await inviteeRepository.findMemberIds(bookingId);
  const invitees = [];
  for (const memberId of memberIds) {
    const member = await memberDirectory.findById(memberId);
    if (!member?.email) continue;
    invitees.push({
      memberId: member.id,
      email: member.email,
      firstName: member.firstName,
      lastName: member.lastName,
    });
  }
  return invitees;
}

async function persistAndNotifyInvitations({
  inviteeRepository,
  eventBus,
  booking,
  organizer,
  space,
  invitees,
}) {
  if (!invitees.length) return [];
  await inviteeRepository.add(
    booking.id,
    invitees.map((invitee) => invitee.id),
  );
  await eventBus.publish(
    MEETING_INVITATION_SENT,
    meetingInvitationSent({
      bookingId: booking.id,
      firstName: organizer.firstName,
      lastName: organizer.lastName,
      spaceName: space.name,
      startsAt: booking.timeSlot.start,
      endsAt: booking.timeSlot.end,
      title: booking.title,
      invitees: invitees.map((invitee) => ({
        memberId: invitee.id,
        email: invitee.email,
        firstName: invitee.firstName,
        lastName: invitee.lastName,
      })),
    }),
  );
  return invitees;
}

async function notifyInviteesCancelled({
  inviteeRepository,
  memberDirectory,
  eventBus,
  booking,
  organizer,
  space,
}) {
  const invitees = await loadInviteeRecipients({
    inviteeRepository,
    memberDirectory,
    bookingId: booking.id,
  });
  if (!invitees.length || !space?.name) return;

  await eventBus.publish(
    MEETING_INVITATION_CANCELLED,
    meetingInvitationCancelled({
      bookingId: booking.id,
      firstName: organizer?.firstName,
      lastName: organizer?.lastName,
      spaceName: space.name,
      startsAt: booking.timeSlot.start,
      endsAt: booking.timeSlot.end,
      title: booking.title,
      invitees,
    }),
  );
}

async function notifyInviteesRescheduled({
  inviteeRepository,
  memberDirectory,
  eventBus,
  booking,
  organizer,
  space,
  previousTimeSlot,
}) {
  const invitees = await loadInviteeRecipients({
    inviteeRepository,
    memberDirectory,
    bookingId: booking.id,
  });
  if (!invitees.length || !space?.name) return;

  await eventBus.publish(
    MEETING_INVITATION_RESCHEDULED,
    meetingInvitationRescheduled({
      bookingId: booking.id,
      firstName: organizer?.firstName,
      lastName: organizer?.lastName,
      spaceName: space.name,
      startsAt: booking.timeSlot.start,
      endsAt: booking.timeSlot.end,
      previousStartsAt: previousTimeSlot.start,
      previousEndsAt: previousTimeSlot.end,
      title: booking.title,
      invitees,
    }),
  );
}

function createInviteMeetingAttendees({
  bookingRepository,
  inviteeRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
}) {
  return async function inviteMeetingAttendees({ bookingId, organizerId, inviteeIds } = {}) {
    const booking = await bookingRepository.findById(bookingId);
    if (!booking) throw new BookingNotFoundError();
    if (booking.memberId !== organizerId) throw new BookingNotOwnedError();
    if (!booking.isActive()) throw new BookingAlreadyCancelledError();
    if (booking.timeSlot.end.getTime() <= now().getTime()) throw new BookingAlreadyEndedError();

    const space = await spaceDirectory.findById(booking.spaceId);
    assertMeetingRoom(space);

    const organizer = await memberDirectory.findById(organizerId);
    const requested = await resolveInvitees({
      inviteeIds,
      organizerId,
      memberDirectory,
    });
    if (requested.length === 0) {
      throw new InvalidInviteeError('Sélectionnez au moins un collègue à prévenir.');
    }

    const existing = new Set(await inviteeRepository.findMemberIds(booking.id));
    const newcomers = requested.filter((invitee) => !existing.has(invitee.id));
    await persistAndNotifyInvitations({
      inviteeRepository,
      eventBus,
      booking,
      organizer: organizer ?? { firstName: null, lastName: null },
      space,
      invitees: newcomers,
    });

    const allIds = await inviteeRepository.findMemberIds(booking.id);
    return { bookingId: booking.id, inviteeIds: allIds, invitedCount: newcomers.length };
  };
}

module.exports = {
  MAX_INVITEES,
  normalizeInviteeIds,
  assertMeetingRoom,
  resolveInvitees,
  persistAndNotifyInvitations,
  notifyInviteesCancelled,
  notifyInviteesRescheduled,
  createInviteMeetingAttendees,
};
