const { TimeSlot } = require('./timeSlot');
const { BookingStatus } = require('./bookingStatus');
const { EventVisibility } = require('./eventVisibility');
const { BookingRules } = require('./bookingRules');
const {
  InvalidTimeSlotError,
  TimeSlotInPastError,
  InvalidEventVisibilityError,
  BookingNotOwnedError,
  BookingAlreadyCancelledError,
  ModificationDeadlinePassedError,
} = require('./errors');

const MS_PER_MINUTE = 60_000;

/** BK-02: a booking cannot start in the past. */
function assertNotInPast(timeSlot, now) {
  if (!(timeSlot instanceof TimeSlot)) throw new InvalidTimeSlotError();
  if (timeSlot.start.getTime() < now.getTime()) throw new TimeSlotInPastError();
}

/**
 * Aggregate root. Only stores IDs of other contexts (memberId, spaceId).
 * Availability against other bookings (BK-03) is checked by AvailabilityPolicy.
 */
class Booking {
  /** Rebuilds a booking as stored: no business check. */
  constructor({
    id,
    memberId,
    spaceId,
    timeSlot,
    status,
    visibility = EventVisibility.PUBLIC,
    title = null,
    recurringBookingId = null,
  }) {
    this.id = id;
    this.memberId = memberId;
    this.spaceId = spaceId;
    this.timeSlot = timeSlot;
    this.status = status;
    this.visibility = visibility;
    this.title = title;
    this.recurringBookingId = recurringBookingId;
  }

  /** BookSpace: creates a confirmed booking. */
  static book({
    id,
    memberId,
    spaceId,
    timeSlot,
    now,
    visibility = EventVisibility.PUBLIC,
    title = null,
    recurringBookingId = null,
  }) {
    assertNotInPast(timeSlot, now);
    if (!Object.values(EventVisibility).includes(visibility)) {
      throw new InvalidEventVisibilityError();
    }
    const trimmedTitle = typeof title === 'string' ? title.trim() : '';

    return new Booking({
      id,
      memberId,
      spaceId,
      timeSlot,
      status: BookingStatus.CONFIRMED,
      visibility,
      title: trimmedTitle || null,
      recurringBookingId,
    });
  }

  isActive() {
    return this.status === BookingStatus.CONFIRMED;
  }

  isOwnedBy(memberId) {
    return this.memberId === memberId;
  }

  /** CancelBooking */
  cancel({ requestedBy, now }) {
    this.#assertCanBeModified({ requestedBy, now });
    this.status = BookingStatus.CANCELLED;
  }

  /**
   * System/admin cancellation (e.g. account deactivation).
   * Skips BK-06/BK-07 — only requires the booking to still be confirmed.
   */
  forceCancel() {
    if (!this.isActive()) throw new BookingAlreadyCancelledError();
    this.status = BookingStatus.CANCELLED;
  }

  /**
   * RescheduleBooking. Returns the previous values so the use case can publish BookingRescheduled.
   * BK-08: the caller must then re-check AvailabilityPolicy, ignoring this booking.
   */
  reschedule({ timeSlot, spaceId = this.spaceId, requestedBy, now }) {
    this.#assertCanBeModified({ requestedBy, now });
    assertNotInPast(timeSlot, now);

    const previousTimeSlot = this.timeSlot;
    const previousSpaceId = this.spaceId;
    this.timeSlot = timeSlot;
    this.spaceId = spaceId;
    return { previousTimeSlot, previousSpaceId };
  }

  #assertCanBeModified({ requestedBy, now }) {
    if (!this.isActive()) throw new BookingAlreadyCancelledError();
    // BK-06: only the owner or an admin
    if (!requestedBy?.isAdmin && !this.isOwnedBy(requestedBy?.memberId)) {
      throw new BookingNotOwnedError();
    }
    // BK-07 + client rule: no change less than 1h before start
    const deadline =
      this.timeSlot.start.getTime() - BookingRules.MODIFICATION_DEADLINE_MINUTES * MS_PER_MINUTE;
    if (now.getTime() > deadline) throw new ModificationDeadlinePassedError();
  }
}

module.exports = { Booking };
