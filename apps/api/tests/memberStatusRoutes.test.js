const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { BookingStatus } = require('../src/booking/domain/bookingStatus');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SPACE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const FUTURE_BOOKING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const NOW = new Date('2027-03-15T10:00:00+01:00');

describe('member status routes (acceptance ID-A06)', () => {
  let app;
  let adminToken;
  let memberToken;
  let memberRepository;
  let bookingRepository;

  beforeAll(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'member@cowork.local',
        passwordHash: 'member-hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
      }),
      new Member({
        id: ADMIN_ID,
        email: 'admin@cowork.local',
        passwordHash: 'admin-hash',
        role: Role.ADMIN,
        accountStatus: AccountStatus.ACTIVE,
      }),
    ]);
    bookingRepository = createInMemoryBookingRepository([
      Booking.book({
        id: FUTURE_BOOKING_ID,
        memberId: MEMBER_ID,
        spaceId: SPACE_ID,
        timeSlot: TimeSlot.create({
          start: '2027-03-15T15:00:00+01:00',
          end: '2027-03-15T16:00:00+01:00',
        }),
        now: new Date('2027-03-15T08:00:00+01:00'),
      }),
    ]);

    app = buildApp({
      identity: {
        memberRepository,
        passwordHasher: {
          async hash(plain) {
            return `hash:${plain}`;
          },
          async verify(hash, plain) {
            return hash === `hash:${plain}` || hash === 'member-hash' || hash === 'admin-hash';
          },
        },
      },
      booking: {
        bookingRepository,
        memberDirectory: {
          async findById(id) {
            const member = await memberRepository.findById(id);
            if (!member) return null;
            return {
              id: member.id,
              email: member.email.value,
              firstName: member.firstName,
              lastName: member.lastName,
              accountStatus: member.accountStatus,
            };
          },
        },
        spaceDirectory: {
          async findById(id) {
            if (id !== SPACE_ID) return null;
            return { id: SPACE_ID, name: 'Salle Ada', isArchived: false };
          },
        },
        now: () => NOW,
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: ADMIN_ID, role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('lets an admin deactivate a member, cancels future bookings, then blocks login', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/deactivate`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({ id: MEMBER_ID, accountStatus: 'INACTIVE' }),
    );
    expect((await bookingRepository.findById(FUTURE_BOOKING_ID)).status).toBe(
      BookingStatus.CANCELLED,
    );

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'member@cowork.local', password: 'any' },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json().code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('lets an admin reactivate a member then allows login', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/reactivate`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(expect.objectContaining({ id: MEMBER_ID, accountStatus: 'ACTIVE' }));

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'member@cowork.local', password: 'any' },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().accessToken).toBeTruthy();
  });

  it('forbids a non-admin from deactivating', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/deactivate`,
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });
});
