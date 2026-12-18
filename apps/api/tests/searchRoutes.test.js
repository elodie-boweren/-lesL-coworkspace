const { buildApp } = require('../src/app');
const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const {
  createInMemorySpaceRepository,
} = require('../src/catalog/infrastructure/inMemorySpaceRepository');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const OTHER_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const ROOM_ID = '7b0c5d2e-1f4a-4c8e-9a1b-2c3d4e5f6a7b';
const DESK_ID = '8c1d6e3f-2a5b-4d9f-8b2c-3d4e5f6a7b8c';
const ARCHIVED_ID = '9d2e7f4a-3b6c-4e0a-9c3d-4e5f6a7b8c9d';
const MINE_ID = '11111111-1111-4111-8111-111111111111';
const THEIRS_ID = '22222222-2222-4222-8222-222222222222';

describe('GET /search', () => {
  let app;
  let memberToken;
  let adminToken;

  beforeAll(async () => {
    const projector = new Equipment({
      id: '33333333-3333-4333-8333-333333333333',
      label: 'Vidéoprojecteur',
    });
    const room = new Space({
      id: ROOM_ID,
      name: 'Salle Ada',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
      equipment: [projector],
    });
    const desk = Space.create({
      id: DESK_ID,
      name: 'Poste 01',
      spaceType: 'DESK',
    });
    const archived = new Space({
      id: ARCHIVED_ID,
      name: 'Salle Archives',
      spaceType: 'MEETING_ROOM',
      capacity: 2,
      isArchived: true,
    });

    const spaceRepository = createInMemorySpaceRepository([room, desk, archived]);
    const bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: MINE_ID,
        memberId: MEMBER_ID,
        spaceId: ROOM_ID,
        timeSlot: TimeSlot.create({ start: at('10:00'), end: at('11:00') }),
        title: 'Daily Ada',
        now: NOW,
      }),
      Booking.book({
        id: THEIRS_ID,
        memberId: OTHER_ID,
        spaceId: ROOM_ID,
        timeSlot: TimeSlot.create({ start: at('12:00'), end: at('13:00') }),
        title: 'Secret Ada',
        now: NOW,
      }),
    ]);

    app = buildApp({
      catalog: { spaceRepository },
      booking: { bookingRepository, spaceRepository },
    });
    await app.ready();
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
    adminToken = app.jwt.sign({ sub: MEMBER_ID, role: 'ADMIN' });
  });

  afterAll(() => app.close());

  it('returns 401 without a token', async () => {
    const res = await app.inject({ method: 'GET', url: '/search?q=ada' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 400 when q is missing or blank', async () => {
    const missing = await app.inject({
      method: 'GET',
      url: '/search',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    const blank = await app.inject({
      method: 'GET',
      url: '/search?q=%20%20',
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(missing.statusCode).toBe(400);
    expect(blank.statusCode).toBe(400);
    expect(blank.json().code).toBe('VALIDATION_ERROR');
  });

  it('returns matching spaces and own bookings only', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/search?q=ada',
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.query).toBe('ada');
    expect(body.spaces).toEqual([expect.objectContaining({ id: ROOM_ID, name: 'Salle Ada' })]);
    expect(body.bookings).toEqual([
      expect.objectContaining({
        id: MINE_ID,
        spaceName: 'Salle Ada',
        title: 'Daily Ada',
      }),
    ]);
    expect(body.bookings.map((b) => b.id)).not.toContain(THEIRS_ID);
  });

  it('matches a space by equipment and hides archived spaces from members', async () => {
    const equipment = await app.inject({
      method: 'GET',
      url: '/search?q=vidéoprojecteur',
      headers: { authorization: `Bearer ${memberToken}` },
    });
    const archived = await app.inject({
      method: 'GET',
      url: '/search?q=archives',
      headers: { authorization: `Bearer ${memberToken}` },
    });

    expect(equipment.statusCode).toBe(200);
    expect(equipment.json().spaces.map((s) => s.id)).toEqual([ROOM_ID]);
    expect(archived.statusCode).toBe(200);
    expect(archived.json().spaces).toEqual([]);
  });

  it('lets an admin find archived spaces', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/search?q=archives',
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().spaces).toEqual([
      expect.objectContaining({ id: ARCHIVED_ID, name: 'Salle Archives', isArchived: true }),
    ]);
  });
});
