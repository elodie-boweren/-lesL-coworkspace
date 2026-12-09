const { createListMyBookings } = require('../src/booking/application/listMyBookings');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('ListMyBookings (acceptance BK-A16)', () => {
  it('returns only bookings belonging to the member', async () => {
    const mine = Booking.book({
      id: 'mine',
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
      now: NOW,
    });
    const theirs = Booking.book({
      id: 'theirs',
      memberId: OTHER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({ start: at('12:00'), end: at('13:00') }),
      now: NOW,
    });

    const listMyBookings = createListMyBookings({
      bookingRepository: {
        async findByMemberId(memberId) {
          return [mine, theirs].filter((b) => b.memberId === memberId);
        },
      },
    });

    const result = await listMyBookings({ memberId: MEMBER_ID });

    expect(result).toHaveLength(1);
    expect(result[0].id).toBe('mine');
  });

  it('returns an empty list when the member has no bookings', async () => {
    const listMyBookings = createListMyBookings({
      bookingRepository: {
        async findByMemberId() {
          return [];
        },
      },
    });

    await expect(listMyBookings({ memberId: MEMBER_ID })).resolves.toEqual([]);
  });
});
