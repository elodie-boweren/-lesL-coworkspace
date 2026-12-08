const { createRescheduleBooking } = require('../src/booking/application/rescheduleBooking');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BOOKING_RESCHEDULED } = require('../src/booking/domain/events');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));
const withCode = (code) => expect.objectContaining({ code });

const OWNER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_SPACE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BOOKING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function seedBooking(repo, overrides = {}) {
  return repo.save(
    Booking.book({
      id: BOOKING_ID,
      memberId: OWNER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
      now: NOW,
      ...overrides,
    }),
  );
}

function createSut(bookingRepository) {
  const published = [];
  const rescheduleBooking = createRescheduleBooking({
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
        if (id === SPACE_ID || id === OTHER_SPACE_ID) {
          return {
            id,
            name: id === SPACE_ID ? 'Poste 01' : 'Poste 02',
            isArchived: false,
          };
        }
        return null;
      },
    },
    eventBus: {
      async publish(eventName, event) {
        published.push({ eventName, event });
      },
    },
    now: () => NOW,
  });
  return { rescheduleBooking, published };
}

describe('RescheduleBooking (acceptance BK-A13 / BK-A14)', () => {
  it('BK-A13: owner moves to a free slot and publishes BookingRescheduled', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const { rescheduleBooking, published } = createSut(bookingRepository);

    const booking = await rescheduleBooking({
      bookingId: BOOKING_ID,
      requestedBy: { memberId: OWNER_ID },
      startsAt: at('14:00'),
      endsAt: at('15:00'),
    });

    expect(booking.timeSlot.start.toISOString()).toBe(new Date(at('14:00')).toISOString());
    expect(published).toEqual([
      expect.objectContaining({
        eventName: BOOKING_RESCHEDULED,
        event: expect.objectContaining({
          bookingId: BOOKING_ID,
          previousStartsAt: new Date(at('10:00')),
          startsAt: new Date(at('14:00')),
        }),
      }),
    ]);
  });

  it('BK-A14: rejects reschedule into an occupied slot (BK-03 / BK-08)', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    await bookingRepository.save(
      Booking.book({
        id: 'other',
        memberId: 'other-member',
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('14:00'), end: at('15:00') }),
        now: NOW,
      }),
    );
    const { rescheduleBooking } = createSut(bookingRepository);

    await expect(
      rescheduleBooking({
        bookingId: BOOKING_ID,
        requestedBy: { memberId: OWNER_ID },
        startsAt: at('14:00'),
        endsAt: at('15:00'),
      }),
    ).rejects.toThrow(withCode('SLOT_ALREADY_BOOKED'));
  });

  it('can move the booking to another free space', async () => {
    const bookingRepository = createInMemoryBookingRepository();
    await seedBooking(bookingRepository);
    const { rescheduleBooking } = createSut(bookingRepository);

    const booking = await rescheduleBooking({
      bookingId: BOOKING_ID,
      requestedBy: { memberId: OWNER_ID },
      spaceId: OTHER_SPACE_ID,
      startsAt: at('10:00'),
      endsAt: at('11:00'),
    });
    expect(booking.spaceId).toBe(OTHER_SPACE_ID);
  });
});
