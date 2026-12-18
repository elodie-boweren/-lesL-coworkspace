const { Booking } = require('../domain/booking');
const { TimeSlot } = require('../domain/timeSlot');
const { BookingStatus } = require('../domain/bookingStatus');

function toDomain(row) {
  return new Booking({
    id: row.id,
    memberId: row.memberId,
    spaceId: row.spaceId,
    timeSlot: new TimeSlot({ start: row.startsAt, end: row.endsAt }),
    status: row.status,
    visibility: row.visibility,
    title: row.title,
    recurringBookingId: row.recurringBookingId,
  });
}

function toRow(booking) {
  return {
    id: booking.id,
    memberId: booking.memberId,
    spaceId: booking.spaceId,
    startsAt: booking.timeSlot.start,
    endsAt: booking.timeSlot.end,
    status: booking.status,
    visibility: booking.visibility,
    title: booking.title,
    recurringBookingId: booking.recurringBookingId,
  };
}

/** Prisma @db.Time expects a Date; wall-clock HH:MM is enough. */
function timeOfDayToDate(hhmm) {
  const [hour, minute] = String(hhmm).split(':').map(Number);
  return new Date(Date.UTC(1970, 0, 1, hour, minute, 0));
}

function isoDateToDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function createPrismaBookingRepository(prisma) {
  async function findActiveForAvailability({ memberId, spaceId }) {
    const rows = await prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        OR: [{ spaceId }, { memberId }],
      },
    });
    return rows.map(toDomain);
  }

  return {
    async findById(id) {
      const row = await prisma.booking.findUnique({ where: { id } });
      return row ? toDomain(row) : null;
    },

    async save(booking) {
      const data = toRow(booking);
      await prisma.booking.upsert({
        where: { id: booking.id },
        create: data,
        update: {
          startsAt: data.startsAt,
          endsAt: data.endsAt,
          status: data.status,
          visibility: data.visibility,
          title: data.title,
          spaceId: data.spaceId,
          recurringBookingId: data.recurringBookingId,
        },
      });
      return booking;
    },

    async saveRecurring(recurring) {
      await prisma.recurringBooking.create({
        data: {
          id: recurring.id,
          memberId: recurring.memberId,
          spaceId: recurring.spaceId,
          frequency: recurring.recurrenceRule.frequency,
          weekday: recurring.recurrenceRule.weekday,
          slotStart: timeOfDayToDate(recurring.recurrenceRule.slotStart),
          slotEnd: timeOfDayToDate(recurring.recurrenceRule.slotEnd),
          startDate: isoDateToDate(recurring.startDate),
          endDate: isoDateToDate(recurring.endDate),
          visibility: recurring.visibility,
          title: recurring.title,
        },
      });
      return recurring;
    },

    findActiveForAvailability,

    /** Alias used by BookRecurringSlot. */
    findActiveForMemberOrSpace: findActiveForAvailability,

    async findByMemberId(memberId) {
      const rows = await prisma.booking.findMany({
        where: { memberId },
        orderBy: { startsAt: 'asc' },
      });
      return rows.map(toDomain);
    },

    /**
     * Confirmed bookings that overlap [from, to) (half-open), for floor-plan occupancy.
     * Includes bookings already in progress at `from` and those starting before `to`.
     */
    async findConfirmedOverlappingRange({ from, to, spaceId }) {
      const rows = await prisma.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          ...(spaceId ? { spaceId } : {}),
          startsAt: { lt: to },
          endsAt: { gt: from },
        },
        orderBy: { startsAt: 'asc' },
      });
      return rows.map(toDomain);
    },

    /** Confirmed bookings whose start is in [from, to) — used by the 24h reminder job. */
    async findConfirmedStartingBetween(from, to) {
      const rows = await prisma.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          startsAt: { gte: from, lt: to },
        },
        orderBy: { startsAt: 'asc' },
      });
      return rows.map(toDomain);
    },
  };
}

module.exports = { createPrismaBookingRepository };
