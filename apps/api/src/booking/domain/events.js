/** @typedef {'BookingConfirmed' | 'BookingCancelled' | 'BookingRescheduled'} BookingEventName */

const BOOKING_CONFIRMED = 'BookingConfirmed';
const BOOKING_CANCELLED = 'BookingCancelled';
const BOOKING_RESCHEDULED = 'BookingRescheduled';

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

module.exports = {
  BOOKING_CONFIRMED,
  BOOKING_CANCELLED,
  BOOKING_RESCHEDULED,
  bookingConfirmed,
  bookingCancelled,
  bookingRescheduled,
};
