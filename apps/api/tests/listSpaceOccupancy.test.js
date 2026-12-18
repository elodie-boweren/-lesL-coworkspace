const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { OccupancyStatus } = require('../src/booking/domain/occupancyStatus');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');
const { createListSpaceOccupancy } = require('../src/booking/application/listSpaceOccupancy');

const at = (time, day = '2027-03-15') => new Date(`${day}T${time}:00+01:00`);

function confirmedBooking({ id, spaceId, start, end, memberId = 'member-1' }) {
  return Booking.book({
    id,
    memberId,
    spaceId,
    timeSlot: TimeSlot.create({ start, end }),
    now: at('08:00'),
  });
}

describe('listSpaceOccupancy', () => {
  it('marks a space BUSY when a confirmed booking covers now', async () => {
    const bookingRepository = createInMemoryBookingRepository([
      confirmedBooking({
        id: 'b1',
        spaceId: 'desk-1',
        start: at('10:00'),
        end: at('11:00'),
      }),
    ]);
    const listSpaceOccupancy = createListSpaceOccupancy({
      bookingRepository,
      now: () => at('10:30'),
    });

    await expect(listSpaceOccupancy()).resolves.toEqual([
      expect.objectContaining({ spaceId: 'desk-1', status: OccupancyStatus.BUSY }),
    ]);
  });

  it('marks a space SOON when the next booking starts within 2 hours', async () => {
    const bookingRepository = createInMemoryBookingRepository([
      confirmedBooking({
        id: 'b1',
        spaceId: 'desk-1',
        start: at('14:00'),
        end: at('15:00'),
      }),
    ]);
    const listSpaceOccupancy = createListSpaceOccupancy({
      bookingRepository,
      now: () => at('12:00'),
    });

    await expect(listSpaceOccupancy()).resolves.toEqual([
      expect.objectContaining({ spaceId: 'desk-1', status: OccupancyStatus.SOON }),
    ]);
  });

  it('keeps a space free when the next booking is more than 2 hours away', async () => {
    const bookingRepository = createInMemoryBookingRepository([
      confirmedBooking({
        id: 'b1',
        spaceId: 'desk-1',
        start: at('14:00'),
        end: at('15:00'),
      }),
    ]);
    const listSpaceOccupancy = createListSpaceOccupancy({
      bookingRepository,
      now: () => at('10:00'),
    });

    await expect(listSpaceOccupancy()).resolves.toEqual([]);
  });

  it('omits free spaces from the response', async () => {
    const bookingRepository = createInMemoryBookingRepository([]);
    const listSpaceOccupancy = createListSpaceOccupancy({
      bookingRepository,
      now: () => at('10:00'),
    });

    await expect(listSpaceOccupancy()).resolves.toEqual([]);
  });
});
