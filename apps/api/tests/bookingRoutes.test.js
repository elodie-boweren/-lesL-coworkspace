const { buildApp } = require('../src/app');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');
const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const BOOKING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

describe('booking HTTP routes', () => {
  let app;
  let memberToken;
  let otherToken;
  let adminToken;
  let bookingRepository;

  beforeAll(async () => {
    bookingRepository = createInMemoryBookingRepository();
    app = buildApp({
      emailSender: createMemoryEmailSender(),
      booking: {
        bookingRepository,
        memberDirectory: {
          async findById(id) {
            if (id === MEMBER_ID) {
              return {
                id: MEMBER_ID,
                email: 'member@cowork.local',
                firstName: 'Ada',
                lastName: 'Lovelace',
                accountStatus: 'ACTIVE',
              };
            }
            if (id === OTHER_ID) {
              return {
                id: OTHER_ID,
                email: 'other@cowork.local',
                accountStatus: 'ACTIVE',
              };
            }
            return null;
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
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
    otherToken = app.jwt.sign({ sub: OTHER_ID, role: 'MEMBER' });
    adminToken = app.jwt.sign({ sub: OTHER_ID, role: 'ADMIN' });
  });

  afterAll(() => app.close());

  describe('POST /bookings', () => {
    it('returns 401 without a token', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/bookings',
        payload: { spaceId: SPACE_ID, startsAt: at('10:00'), endsAt: at('11:00') },
      });
      expect(res.statusCode).toBe(401);
    });

    it('creates a booking for an authenticated member', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/bookings',
        headers: { authorization: `Bearer ${memberToken}` },
        payload: { spaceId: SPACE_ID, startsAt: at('10:00'), endsAt: at('11:00') },
      });
      expect(res.statusCode).toBe(201);
      expect(res.json()).toEqual(
        expect.objectContaining({
          memberId: MEMBER_ID,
          spaceId: SPACE_ID,
          status: 'CONFIRMED',
        }),
      );
    });

    it('returns 409 when the space slot is already taken (BK-03)', async () => {
      await bookingRepository.save(
        Booking.book({
          id: 'existing-conflict',
          memberId: 'other-member',
          spaceId: SPACE_ID,
          timeSlot: TimeSlot.create({ start: at('14:00'), end: at('15:00') }),
          now: NOW,
        }),
      );

      const res = await app.inject({
        method: 'POST',
        url: '/bookings',
        headers: { authorization: `Bearer ${memberToken}` },
        payload: { spaceId: SPACE_ID, startsAt: at('14:00'), endsAt: at('15:00') },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().code).toBe('SLOT_ALREADY_BOOKED');
    });
  });

  describe('GET /occupancy', () => {
    it('returns SOON for a confirmed booking starting within 2 hours', async () => {
      // NOW is 08:00; booking at 10:00 is exactly at the 2h boundary (inclusive).
      await bookingRepository.save(
        Booking.book({
          id: 'occ-soon',
          memberId: MEMBER_ID,
          spaceId: SPACE_ID,
          timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
          now: NOW,
        }),
      );

      const res = await app.inject({
        method: 'GET',
        url: '/occupancy',
        headers: { authorization: `Bearer ${memberToken}` },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual(
        expect.arrayContaining([expect.objectContaining({ spaceId: SPACE_ID, status: 'SOON' })]),
      );
    });
  });

  describe('DELETE /bookings/:id', () => {
    beforeEach(async () => {
      await bookingRepository.save(
        Booking.book({
          id: BOOKING_ID,
          memberId: MEMBER_ID,
          spaceId: SPACE_ID,
          timeSlot: TimeSlot.create({ start: at('16:00'), end: at('17:00') }),
          now: NOW,
        }),
      );
    });

    it('lets the owner cancel', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${memberToken}` },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe('CANCELLED');
    });

    it('forbids another member (BK-06)', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${otherToken}` },
      });
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('BOOKING_NOT_OWNED');
    });

    it('lets an admin cancel another member’s booking', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${adminToken}` },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().status).toBe('CANCELLED');
    });
  });

  describe('PATCH /bookings/:id', () => {
    beforeEach(async () => {
      await bookingRepository.save(
        Booking.book({
          id: BOOKING_ID,
          memberId: MEMBER_ID,
          spaceId: SPACE_ID,
          timeSlot: TimeSlot.create({ start: at('11:00'), end: at('12:00') }),
          now: NOW,
        }),
      );
    });

    it('lets the owner reschedule to a free slot', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${memberToken}` },
        payload: { startsAt: at('12:00'), endsAt: at('13:00') },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().startsAt).toBe(new Date(at('12:00')).toISOString());
    });

    it('lets an admin reschedule another member’s booking', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${adminToken}` },
        payload: { startsAt: at('12:00'), endsAt: at('13:00') },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().startsAt).toBe(new Date(at('12:00')).toISOString());
    });

    it('returns 409 when the new slot conflicts', async () => {
      await bookingRepository.save(
        Booking.book({
          id: 'blocker',
          memberId: 'other-member',
          spaceId: SPACE_ID,
          timeSlot: TimeSlot.create({ start: at('12:00'), end: at('13:00') }),
          now: NOW,
        }),
      );

      const res = await app.inject({
        method: 'PATCH',
        url: `/bookings/${BOOKING_ID}`,
        headers: { authorization: `Bearer ${memberToken}` },
        payload: { startsAt: at('12:00'), endsAt: at('13:00') },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json().code).toBe('SLOT_ALREADY_BOOKED');
    });
  });
});
