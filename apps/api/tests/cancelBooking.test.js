const { createCancelBooking } = require('../src/booking/application/cancelBooking');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');
const { BOOKING_CANCELLED } = require('../src/booking/domain/events');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));
const withCode = (code) => expect.objectContaining({ code });

const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BOOKING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function seedBooking(repo) {
  return repo.save(
    Booking.book({
      id: BOOKING_ID,
      memberId: OWNER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
      now: NOW,
    }),
  );
}

function createSut(bookingRepository) {
  const published = [];
  const cancelBooking = createCancelBooking({
    bookingRepository,
    memberDirectory: {
      async findById(id) {
        if (id !== OWNER_ID) return null;
        return {
          id: OWNER_ID,
          email: 'member@cowork.local',
          firstName: 'Ada',
          accountStatus: 'ACTIVE',
        };
      },
    },
    spaceDirectory: {
      async findById(id) {
        if (id !== SPACE_ID) return null;
        return { id: SPACE_ID, name: 'Poste 01', isArchived: false };
      },
    },
    eventBus: {
      async publish(eventName, event) {
        published.push({ eventName, event });
      },
    },
    now: () => NOW,
  });
  return { cancelBooking, published };
}

describe('CancelBooking (acceptance BK-A09 / BK-A10 / BK-A11 / BK-A12)', () => {
  it('BK-A10: owner cancels ≥ 1 h before start and publishes BookingCancelled', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const { cancelBooking, published } = createSut(bookingRepository);

    const booking = await cancelBooking({
      bookingId: BOOKING_ID,
      requestedBy: { memberId: OWNER_ID },
    });

    expect(booking.status).toBe(BookingStatus.CANCELLED);
    expect(published).toEqual([
      expect.objectContaining({
        eventName: BOOKING_CANCELLED,
        event: expect.objectContaining({
          bookingId: BOOKING_ID,
          email: 'member@cowork.local',
          spaceName: 'Poste 01',
        }),
      }),
    ]);
  });

  it('BK-A12: admin can cancel another member’s booking', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const { cancelBooking } = createSut(bookingRepository);

    const booking = await cancelBooking({
      bookingId: BOOKING_ID,
      requestedBy: { memberId: OTHER_ID, isAdmin: true },
    });
    expect(booking.status).toBe(BookingStatus.CANCELLED);
  });

  it('BK-A09: another member cannot cancel (BK-06)', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const { cancelBooking } = createSut(bookingRepository);

    await expect(
      cancelBooking({
        bookingId: BOOKING_ID,
        requestedBy: { memberId: OTHER_ID },
      }),
    ).rejects.toThrow(withCode('BOOKING_NOT_OWNED'));
  });

  it('BK-A11: refuses cancel less than 1 h before start (BK-07)', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const cancelBooking = createCancelBooking({
      bookingRepository,
      memberDirectory: {
        async findById() {
          return null;
        },
      },
      spaceDirectory: {
        async findById() {
          return null;
        },
      },
      eventBus: { async publish() {} },
      now: () => new Date(at('09:30')),
    });

    await expect(
      cancelBooking({
        bookingId: BOOKING_ID,
        requestedBy: { memberId: OWNER_ID },
      }),
    ).rejects.toThrow(withCode('MODIFICATION_DEADLINE_PASSED'));
  });
});
