const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SPACE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const UPCOMING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const PAST_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const PHOTO_URL = '/uploads/members/ada.jpg';

describe('admin member detail routes', () => {
  let app;
  let adminToken;
  let memberToken;
  let memberRepository;
  let removedPhotos;

  beforeAll(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'ada@cowork.local',
        passwordHash: 'member-hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Ada',
        lastName: 'Lovelace',
        phone: '0102030405',
        photoUrl: PHOTO_URL,
      }),
      new Member({
        id: ADMIN_ID,
        email: 'admin@cowork.local',
        passwordHash: 'admin-hash',
        role: Role.ADMIN,
        accountStatus: AccountStatus.ACTIVE,
      }),
    ]);
    const bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: UPCOMING_ID,
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({
          start: '2027-03-16T10:00:00+01:00',
          end: '2027-03-16T11:00:00+01:00',
        }),
        now: new Date('2027-03-15T08:00:00+01:00'),
      }),
      Booking.book({
        id: PAST_ID,
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({
          start: '2027-03-10T10:00:00+01:00',
          end: '2027-03-10T11:00:00+01:00',
        }),
        now: new Date('2027-03-09T08:00:00+01:00'),
      }),
    ]);
    removedPhotos = [];

    app = buildApp({
      identity: {
        memberRepository,
        memberPhotoStorage: {
          async remove(photoUrl) {
            removedPhotos.push(photoUrl);
          },
        },
        passwordHasher: {
          async hash(plain) {
            return `hash:${plain}`;
          },
          async verify() {
            return true;
          },
        },
      },
      booking: {
        bookingRepository,
        spaceDirectory: {
          async findById(id) {
            if (id !== SPACE_ID) return null;
            return { id: SPACE_ID, name: 'Salle Ada', isArchived: false };
          },
        },
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: ADMIN_ID, role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('returns member profile details for an admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/admin/members/${MEMBER_ID}`,
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: MEMBER_ID,
      email: 'ada@cowork.local',
      role: 'MEMBER',
      accountStatus: 'ACTIVE',
      firstName: 'Ada',
      lastName: 'Lovelace',
      phone: '0102030405',
      photoUrl: PHOTO_URL,
    });
  });

  it('lets an admin update member info', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/admin/members/${MEMBER_ID}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { firstName: 'Augusta', lastName: 'King', phone: null },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({
        id: MEMBER_ID,
        firstName: 'Augusta',
        lastName: 'King',
        phone: null,
      }),
    );
  });

  it('lets an admin delete a member photo', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/admin/members/${MEMBER_ID}/photo`,
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().photoUrl).toBeNull();
    expect((await memberRepository.findById(MEMBER_ID)).photoUrl).toBeNull();
    expect(removedPhotos).toEqual([PHOTO_URL]);
  });

  it('lists the member upcoming and past bookings', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/admin/members/${MEMBER_ID}/bookings`,
      headers: { authorization: `Bearer ${adminToken}` },
    });

    expect(res.statusCode).toBe(200);
    const ids = res.json().map((booking) => booking.id);
    expect(ids).toEqual(expect.arrayContaining([UPCOMING_ID, PAST_ID]));
    expect(res.json()[0]).toEqual(
      expect.objectContaining({
        memberId: MEMBER_ID,
        spaceName: 'Salle Ada',
      }),
    );
  });

  it('returns 404 for an unknown member', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/members/ffffffff-ffff-4fff-8fff-ffffffffffff',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(404);
    expect(res.json().code).toBe('MEMBER_NOT_FOUND');
  });

  it('forbids a non-admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/admin/members/${MEMBER_ID}`,
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('returns 401 without a token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/admin/members/${MEMBER_ID}/bookings`,
    });
    expect(res.statusCode).toBe(401);
  });
});
