const { createBookSpace } = require('../src/booking/application/bookSpace');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');
const { BOOKING_CONFIRMED } = require('../src/booking/domain/events');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));
const withCode = (code) => expect.objectContaining({ code });

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_SPACE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

function createDirs({
  accountStatus = 'ACTIVE',
  spaceArchived = false,
  spaceMissing = false,
} = {}) {
  return {
    memberDirectory: {
      async findById(id) {
        if (id !== MEMBER_ID) return null;
        return {
          id: MEMBER_ID,
          email: 'member@cowork.local',
          firstName: 'Ada',
          lastName: 'Lovelace',
          accountStatus,
        };
      },
    },
    spaceDirectory: {
      async findById(id) {
        if (spaceMissing) return null;
        if (id === SPACE_ID || id === OTHER_SPACE_ID) {
          return {
            id,
            name: id === SPACE_ID ? 'Poste 01' : 'Poste 02',
            isArchived: spaceArchived,
          };
        }
        return null;
      },
    },
  };
}

function createSut(overrides = {}) {
  const bookingRepository = overrides.bookingRepository ?? createInMemoryBookingRepository();
  const published = [];
  const eventBus = {
    async publish(eventName, event) {
      published.push({ eventName, event });
    },
  };
  const dirs = createDirs(overrides.dirs);
  const bookSpace = createBookSpace({
    bookingRepository,
    memberDirectory: dirs.memberDirectory,
    spaceDirectory: dirs.spaceDirectory,
    eventBus,
    now: () => NOW,
    idGenerator: () => 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  });
  return { bookSpace, bookingRepository, published };
}

describe('BookSpace (acceptance BK-A01 / BK-A06 / BK-A07 / BK-A08)', () => {
  it('BK-A01: books a valid desk slot and publishes BookingConfirmed', async () => {
    const { bookSpace, bookingRepository, published } = createSut();

    const booking = await bookSpace({
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      startsAt: at('10:00'),
      endsAt: at('11:00'),
    });

    expect(booking.status).toBe(BookingStatus.CONFIRMED);
    expect(booking.spaceId).toBe(SPACE_ID);
    expect(await bookingRepository.findById(booking.id)).toEqual(booking);
    expect(published).toEqual([
      expect.objectContaining({
        eventName: BOOKING_CONFIRMED,
        event: expect.objectContaining({
          bookingId: booking.id,
          email: 'member@cowork.local',
          spaceName: 'Poste 01',
        }),
      }),
    ]);
  });

  it('BK-A06: rejects overlapping booking on the same space (BK-03)', async () => {
    const bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: 'existing',
        memberId: 'other-member',
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('10:30'), end: at('11:30') }),
        now: NOW,
      }),
    ]);
    const { bookSpace } = createSut({ bookingRepository });

    await expect(
      bookSpace({
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        startsAt: at('10:00'),
        endsAt: at('11:00'),
      }),
    ).rejects.toThrow(withCode('SLOT_ALREADY_BOOKED'));
  });

  it('BK-A07: rejects overlapping booking for the same member on another space (BK-11)', async () => {
    const bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: 'existing',
        memberId: MEMBER_ID,
        spaceId: OTHER_SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
        now: NOW,
      }),
    ]);
    const { bookSpace } = createSut({ bookingRepository });

    await expect(
      bookSpace({
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        startsAt: at('10:30'),
        endsAt: at('11:30'),
      }),
    ).rejects.toThrow(withCode('MEMBER_ALREADY_BOOKED'));
  });

  it('BK-A08: rejects booking when the member is not ACTIVE (BK-04)', async () => {
    const { bookSpace } = createSut({ dirs: { accountStatus: 'PENDING_APPROVAL' } });

    await expect(
      bookSpace({
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        startsAt: at('10:00'),
        endsAt: at('11:00'),
      }),
    ).rejects.toThrow(withCode('MEMBER_CANNOT_BOOK'));
  });

  it('rejects booking an archived space', async () => {
    const { bookSpace } = createSut({ dirs: { spaceArchived: true } });

    await expect(
      bookSpace({
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        startsAt: at('10:00'),
        endsAt: at('11:00'),
      }),
    ).rejects.toThrow(withCode('SPACE_NOT_BOOKABLE'));
  });
});
