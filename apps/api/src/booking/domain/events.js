/** @typedef {'BookingConfirmed' | 'BookingCancelled' | 'BookingRescheduled' | 'MeetingInvitationSent' | 'MeetingInvitationCancelled' | 'MeetingInvitationRescheduled'} BookingEventName */

const BOOKING_CONFIRMED = 'BookingConfirmed';
const BOOKING_CANCELLED = 'BookingCancelled';
const BOOKING_RESCHEDULED = 'BookingRescheduled';
const MEETING_INVITATION_SENT = 'MeetingInvitationSent';
const MEETING_INVITATION_CANCELLED = 'MeetingInvitationCancelled';
const MEETING_INVITATION_RESCHEDULED = 'MeetingInvitationRescheduled';

/**
 * @param {{ firstName?: string, lastName?: string, memberName?: string }} props
 * @returns {string|undefined}
 */
function resolveMemberName(props) {
  if (props.memberName) return props.memberName;
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return name || undefined;
}

/**
 * Emitted after a successful BookSpace (or equivalent).
 * Notifications: booking confirmation email to the member.
 *
 * @param {{
 *   bookingId: string,
 *   memberId: string,
 *   email: string,
 *   spaceName: string,
 *   startsAt: Date|string,
 *   endsAt: Date|string,
 *   memberName?: string,
 *   firstName?: string,
 *   lastName?: string,
 * }} props
 */
function bookingConfirmed(props) {
  if (!props.email) throw new Error('bookingConfirmed requires email');
  if (!props.spaceName) throw new Error('bookingConfirmed requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('bookingConfirmed requires startsAt and endsAt');
  }

  return {
    type: BOOKING_CONFIRMED,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    memberId: props.memberId,
    email: props.email,
    memberName: resolveMemberName(props),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
  };
}

/**
 * Emitted after CancelBooking.
 * Notifications: cancellation email to the member.
 *
 * @param {{
 *   bookingId: string,
 *   memberId: string,
 *   email: string,
 *   spaceName: string,
 *   startsAt: Date|string,
 *   endsAt: Date|string,
 *   memberName?: string,
 *   firstName?: string,
 *   lastName?: string,
 * }} props
 */
function bookingCancelled(props) {
  if (!props.email) throw new Error('bookingCancelled requires email');
  if (!props.spaceName) throw new Error('bookingCancelled requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('bookingCancelled requires startsAt and endsAt');
  }

  return {
    type: BOOKING_CANCELLED,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    memberId: props.memberId,
    email: props.email,
    memberName: resolveMemberName(props),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
  };
}

/**
 * Emitted after a successful RescheduleBooking.
 * Notifications: modification-accepted email to the member.
 *
 * @param {{
 *   bookingId: string,
 *   memberId: string,
 *   email: string,
 *   spaceName: string,
 *   startsAt: Date|string,
 *   endsAt: Date|string,
 *   previousStartsAt: Date|string,
 *   previousEndsAt: Date|string,
 *   memberName?: string,
 *   firstName?: string,
 *   lastName?: string,
 * }} props
 */
function bookingRescheduled(props) {
  if (!props.email) throw new Error('bookingRescheduled requires email');
  if (!props.spaceName) throw new Error('bookingRescheduled requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('bookingRescheduled requires startsAt and endsAt');
  }
  if (props.previousStartsAt == null || props.previousEndsAt == null) {
    throw new Error('bookingRescheduled requires previousStartsAt and previousEndsAt');
  }

  return {
    type: BOOKING_RESCHEDULED,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    memberId: props.memberId,
    email: props.email,
    memberName: resolveMemberName(props),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
    previousStartsAt: props.previousStartsAt,
    previousEndsAt: props.previousEndsAt,
  };
}

function requireInvitees(invitees) {
  if (!Array.isArray(invitees) || invitees.length === 0) {
    throw new Error('meeting invitation event requires invitees');
  }
  for (const invitee of invitees) {
    if (!invitee?.email) throw new Error('meeting invitation invitee requires email');
  }
}

/**
 * Emitted after invitees are persisted for a meeting-room booking.
 * Notifications: invitation email to each invitee (no booking created for them).
 */
function meetingInvitationSent(props) {
  if (!props.spaceName) throw new Error('meetingInvitationSent requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('meetingInvitationSent requires startsAt and endsAt');
  }
  requireInvitees(props.invitees);

  return {
    type: MEETING_INVITATION_SENT,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    organizerName: resolveMemberName({
      memberName: props.organizerName,
      firstName: props.firstName,
      lastName: props.lastName,
    }),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
    title: props.title ?? null,
    invitees: props.invitees.map((invitee) => ({
      memberId: invitee.memberId,
      email: invitee.email,
      memberName: resolveMemberName(invitee),
    })),
  };
}

function meetingInvitationCancelled(props) {
  if (!props.spaceName) throw new Error('meetingInvitationCancelled requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('meetingInvitationCancelled requires startsAt and endsAt');
  }
  requireInvitees(props.invitees);

  return {
    type: MEETING_INVITATION_CANCELLED,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    organizerName: resolveMemberName({
      memberName: props.organizerName,
      firstName: props.firstName,
      lastName: props.lastName,
    }),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
    title: props.title ?? null,
    invitees: props.invitees.map((invitee) => ({
      memberId: invitee.memberId,
      email: invitee.email,
      memberName: resolveMemberName(invitee),
    })),
  };
}

function meetingInvitationRescheduled(props) {
  if (!props.spaceName) throw new Error('meetingInvitationRescheduled requires spaceName');
  if (props.startsAt == null || props.endsAt == null) {
    throw new Error('meetingInvitationRescheduled requires startsAt and endsAt');
  }
  if (props.previousStartsAt == null || props.previousEndsAt == null) {
    throw new Error('meetingInvitationRescheduled requires previousStartsAt and previousEndsAt');
  }
  requireInvitees(props.invitees);

  return {
    type: MEETING_INVITATION_RESCHEDULED,
    occurredAt: new Date().toISOString(),
    bookingId: props.bookingId,
    organizerName: resolveMemberName({
      memberName: props.organizerName,
      firstName: props.firstName,
      lastName: props.lastName,
    }),
    spaceName: props.spaceName,
    startsAt: props.startsAt,
    endsAt: props.endsAt,
    previousStartsAt: props.previousStartsAt,
    previousEndsAt: props.previousEndsAt,
    title: props.title ?? null,
    invitees: props.invitees.map((invitee) => ({
      memberId: invitee.memberId,
      email: invitee.email,
      memberName: resolveMemberName(invitee),
    })),
  };
}

module.exports = {
  BOOKING_CONFIRMED,
  BOOKING_CANCELLED,
  BOOKING_RESCHEDULED,
  MEETING_INVITATION_SENT,
  MEETING_INVITATION_CANCELLED,
  MEETING_INVITATION_RESCHEDULED,
  bookingConfirmed,
  bookingCancelled,
  bookingRescheduled,
  meetingInvitationSent,
  meetingInvitationCancelled,
  meetingInvitationRescheduled,
};
