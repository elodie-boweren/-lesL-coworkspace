const { createBookRecurringSlot } = require('../src/booking/application/bookRecurringSlot');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');

const at = (time, day) => `${day}T${time}:00+01:00`;
const withCode = (code) => expect.objectContaining({ code });

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const NOW = new Date(at('08:00', '2027-03-01'));

/**
 * BK-A15 / BK-09: weekly series over ≤ 3 months.
 * Conflicting occurrences are reported and skipped; others are created.
 */
describe('BookRecurringSlot (acceptance BK-A15)', () => {
  function createSut({ existingBookings = [] } = {}) {
    const saved = [];
    const bookingRepository = {
      async save(booking) {
        saved.push(booking);
      },
      async findActiveForMemberOrSpace({ memberId, spaceId }) {
        return [...existingBookings, ...saved].filter(
          (b) => b.isActive() && (b.memberId === memberId || b.spaceId === spaceId),
        );
      },
      async saveRecurring() {},
    };

    const bookRecurringSlot = createBookRecurringSlot({
      bookingRepository,
      memberDirectory: {
        async findById(id) {
          if (id !== MEMBER_ID) return null;
          return {
            id: MEMBER_ID,
            email: 'member@cowork.local',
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
      eventBus: { async publish() {} },
      now: () => NOW,
      idGenerator: (() => {
        let n = 0;
        return () => `id-${++n}`;
      })(),
    });

    return { bookRecurringSlot, saved };
  }

  it('creates weekly occurrences within a 3-month horizon', async () => {
    const { bookRecurringSlot, saved } = createSut();

    const result = await bookRecurringSlot({
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      frequency: 'WEEKLY',
      weekday: 1, // Monday
      slotStart: '10:00',
      slotEnd: '11:00',
      startDate: '2027-03-01',
      endDate: '2027-03-29', // 5 Mondays: 1,8,15,22,29 March 2027
    });

    expect(result.conflicts).toEqual([]);
    expect(result.created).toHaveLength(5);
    expect(saved).toHaveLength(5);
    expect(saved.every((b) => b.status === BookingStatus.CONFIRMED)).toBe(true);
    expect(saved.every((b) => b.recurringBookingId)).toBeTruthy();
  });

  it('BK-09: skips a conflicting occurrence and reports it (does not create that booking)', async () => {
    const clash = Booking.book({
      id: 'blocker',
      memberId: 'other-member',
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({
        start: at('10:00', '2027-03-15'),
        end: at('11:00', '2027-03-15'),
      }),
      now: NOW,
    });
    const { bookRecurringSlot, saved } = createSut({ existingBookings: [clash] });

    const result = await bookRecurringSlot({
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      frequency: 'WEEKLY',
      weekday: 1,
      slotStart: '10:00',
      slotEnd: '11:00',
      startDate: '2027-03-01',
      endDate: '2027-03-29',
    });

    expect(result.created).toHaveLength(4);
    expect(saved).toHaveLength(4);
    expect(result.conflicts).toEqual([
      expect.objectContaining({
        date: '2027-03-15',
        code: 'SLOT_ALREADY_BOOKED',
      }),
    ]);
    expect(saved.some((b) => b.timeSlot.start.toISOString().startsWith('2027-03-15'))).toBe(
      false,
    );
  });

  it('rejects a series longer than 3 months', async () => {
    const { bookRecurringSlot } = createSut();

    await expect(
      bookRecurringSlot({
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        frequency: 'WEEKLY',
        weekday: 1,
        slotStart: '10:00',
        slotEnd: '11:00',
        startDate: '2027-03-01',
        endDate: '2027-07-01',
      }),
    ).rejects.toThrow(withCode('RECURRENCE_HORIZON_EXCEEDED'));
  });
});
