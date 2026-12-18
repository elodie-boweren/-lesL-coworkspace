const { buildApp } = require('../src/app');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-16') => `${day}T${time}:00+01:00`;
const NOW = new Date('2027-03-15T08:00:00+01:00');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_SPACE = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('GET /availability/week', () => {
  let app;
  let memberToken;

  beforeAll(async () => {
    const bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: 'mine',
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('10:00', '2027-03-16'), end: at('11:00', '2027-03-16') }),
        now: NOW,
      }),
      Booking.book({
        id: 'theirs',
        memberId: OTHER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({ start: at('14:00', '2027-03-17'), end: at('15:00', '2027-03-17') }),
        now: NOW,
      }),
      Booking.book({
        id: 'other-space',
        memberId: OTHER_ID,
        spaceId: OTHER_SPACE,
        timeSlot: TimeSlot.create({ start: at('10:00', '2027-03-16'), end: at('11:00', '2027-03-16') }),
        now: NOW,
      }),
    ]);

    app = buildApp({
      booking: {
        bookingRepository,
        spaceDirectory: {
          async findById(id) {
            if (id === SPACE_ID) return { id: SPACE_ID, name: 'Salle Gamma', isArchived: false };
            if (id === OTHER_SPACE) return { id: OTHER_SPACE, name: 'Autre', isArchived: false };
            return null;
          },
        },
      },
    });
    await app.ready();
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('returns BUSY and MINE slots for the space week without member identity', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/availability/week?spaceId=${SPACE_ID}&weekStart=2027-03-15`,
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      spaceId: SPACE_ID,
      weekStart: '2027-03-15',
      weekEnd: '2027-03-20',
      slots: [
        expect.objectContaining({ kind: 'MINE' }),
        expect.objectContaining({ kind: 'BUSY' }),
      ],
    });
    expect(res.json().slots.every((slot) => !('memberId' in slot))).toBe(true);
  });

  it('rejects a weekStart that is not a Monday', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/availability/week?spaceId=${SPACE_ID}&weekStart=2027-03-16`,
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_WEEK_START');
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/availability/week?spaceId=${SPACE_ID}&weekStart=2027-03-15`,
    });
    expect(res.statusCode).toBe(401);
  });
});
