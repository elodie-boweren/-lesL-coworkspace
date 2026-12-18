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

function createPrismaBookingRepository(prisma) {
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

    async findActiveForAvailability({ memberId, spaceId }) {
      const rows = await prisma.booking.findMany({
        where: {
          status: BookingStatus.CONFIRMED,
          OR: [{ spaceId }, { memberId }],
        },
      });
      return rows.map(toDomain);
    },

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
  };
}

module.exports = { createPrismaBookingRepository };
