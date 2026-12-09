const { buildApp } = require('../src/app');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('GET /bookings (acceptance BK-A16)', () => {
  let app;
  let memberToken;

  beforeAll(async () => {
    const bookings = [
      Booking.book({
        id: 'mine',
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
        now: NOW,
      }),
      Booking.book({
        id: 'theirs',
        memberId: OTHER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('12:00'), end: at('13:00') }),
        now: NOW,
      }),
    ];

    app = buildApp({
      booking: {
        bookingRepository: {
          async findByMemberId(memberId) {
            return bookings.filter((b) => b.memberId === memberId);
          },
        },
        spaceDirectory: {
          async findById(id) {
            if (id !== SPACE_ID) return null;
            return { id: SPACE_ID, name: 'Poste 01', isArchived: false };
          },
        },
      },
    });
    await app.ready();
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('returns only the authenticated member bookings', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/bookings',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([
      expect.objectContaining({
        id: 'mine',
        spaceId: SPACE_ID,
        status: 'CONFIRMED',
      }),
    ]);
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/bookings' });
    expect(res.statusCode).toBe(401);
  });
});
