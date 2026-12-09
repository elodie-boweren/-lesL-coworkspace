const { buildApp } = require('../src/app');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');

const at = (time, day) => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00', '2027-03-01'));
const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('POST /bookings/recurring (acceptance BK-A15)', () => {
  let app;
  let token;

  beforeAll(async () => {
    const existing = [];
    app = buildApp({
      booking: {
        bookingRepository: {
          async save(booking) {
            existing.push(booking);
          },
          async findActiveForMemberOrSpace({ memberId, spaceId }) {
            return existing.filter(
              (b) => b.isActive() && (b.memberId === memberId || b.spaceId === spaceId),
            );
          },
          async saveRecurring() {},
        },
        memberDirectory: {
          async findById(id) {
            if (id !== MEMBER_ID) return null;
            return { id: MEMBER_ID, email: 'member@cowork.local', accountStatus: 'ACTIVE' };
          },
        },
        spaceDirectory: {
          async findById(id) {
            if (id !== SPACE_ID) return null;
            return { id: SPACE_ID, name: 'Poste 01', isArchived: false };
          },
        },
        now: () => NOW,
      },
    });
    await app.ready();
    token = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });

    // Seed a clash on 2027-03-15 so the response must include conflicts.
    existing.push(
      Booking.book({
        id: 'blocker',
        memberId: 'other-member',
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({
          start: at('10:00', '2027-03-15'),
          end: at('11:00', '2027-03-15'),
        }),
        now: NOW,
      }),
    );
  });

  afterAll(() => app.close());

  it('returns created occurrences and conflict warnings', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/bookings/recurring',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        spaceId: SPACE_ID,
        frequency: 'WEEKLY',
        weekday: 1,
        slotStart: '10:00',
        slotEnd: '11:00',
        startDate: '2027-03-01',
        endDate: '2027-03-29',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().created).toHaveLength(4);
    expect(res.json().conflicts).toEqual([
      expect.objectContaining({ date: '2027-03-15', code: 'SLOT_ALREADY_BOOKED' }),
    ]);
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/bookings/recurring',
      payload: {
        spaceId: SPACE_ID,
        frequency: 'WEEKLY',
        weekday: 1,
        slotStart: '10:00',
        slotEnd: '11:00',
        startDate: '2027-03-01',
        endDate: '2027-03-29',
      },
    });
    expect(res.statusCode).toBe(401);
  });
});
