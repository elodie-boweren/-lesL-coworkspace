const { randomUUID } = require('node:crypto');
const { AccountStatus } = require('../../identity/domain/accountStatus');
const { AvailabilityPolicy } = require('../domain/availabilityPolicy');
const { Booking } = require('../domain/booking');
const {
  MemberCannotBookError,
  MemberAlreadyBookedError,
  SlotAlreadyBookedError,
  SpaceNotBookableError,
  SpaceNotFoundError,
} = require('../domain/errors');
const { BOOKING_CONFIRMED, bookingConfirmed } = require('../domain/events');
const { RecurringBooking } = require('../domain/recurringBooking');

function findActive(bookingRepository, query) {
  if (typeof bookingRepository.findActiveForMemberOrSpace === 'function') {
    return bookingRepository.findActiveForMemberOrSpace(query);
  }
  return bookingRepository.findActiveForAvailability(query);
}

/**
 * BookRecurringSlot — create a RecurringBooking series and confirm each free occurrence.
 * BK-09 / J2: conflicting occurrences are reported and skipped; others are created.
 */
function createBookRecurringSlot({
  bookingRepository,
  memberDirectory,
  spaceDirectory,
  eventBus,
  now = () => new Date(),
  idGenerator = () => randomUUID(),
}) {
  return async function bookRecurringSlot({
    memberId,
    spaceId,
    frequency,
    weekday,
    slotStart,
    slotEnd,
    startDate,
    endDate,
    visibility,
    title,
  } = {}) {
    const member = await memberDirectory.findById(memberId);
    if (!member || member.accountStatus !== AccountStatus.ACTIVE) {
      throw new MemberCannotBookError();
    }

    const space = await spaceDirectory.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();
    if (space.isArchived) throw new SpaceNotBookableError();

    const series = RecurringBooking.create({
      id: idGenerator(),
      memberId,
      spaceId,
      frequency,
      weekday,
      slotStart,
      slotEnd,
      startDate,
      endDate,
      visibility,
      title,
    });

    if (typeof bookingRepository.saveRecurring === 'function') {
      await bookingRepository.saveRecurring(series);
    }

    const created = [];
    const conflicts = [];
    const clock = now();

    for (const { date, timeSlot } of series.generateOccurrences()) {
      const candidate = Booking.book({
        id: idGenerator(),
        memberId,
        spaceId,
        timeSlot,
        now: clock,
        visibility: series.visibility,
        title: series.title,
        recurringBookingId: series.id,
      });

      const existing = await findActive(bookingRepository, { memberId, spaceId });
      try {
        AvailabilityPolicy.assertAvailable(candidate, existing);
      } catch (error) {
        if (error instanceof SlotAlreadyBookedError || error instanceof MemberAlreadyBookedError) {
          conflicts.push({ date, code: error.code });
          continue;
        }
        throw error;
      }

      await bookingRepository.save(candidate);
      created.push(candidate);

      await eventBus.publish(
        BOOKING_CONFIRMED,
        bookingConfirmed({
          bookingId: candidate.id,
          memberId: candidate.memberId,
          email: member.email,
          firstName: member.firstName,
          lastName: member.lastName,
          spaceName: space.name,
          startsAt: candidate.timeSlot.start,
          endsAt: candidate.timeSlot.end,
        }),
      );
    }

    return { created, conflicts, recurringBookingId: series.id };
  };
}

module.exports = { createBookRecurringSlot };
