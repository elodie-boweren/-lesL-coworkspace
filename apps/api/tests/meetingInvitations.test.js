const { buildApp } = require('../src/app');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const {
  createInMemoryBookingRepository,
} = require('../src/booking/infrastructure/inMemoryBookingRepository');
const {
  createInMemoryBookingInviteeRepository,
} = require('../src/booking/infrastructure/inMemoryBookingInviteeRepository');
const { createMemoryEmailSender } = require('../src/notification/infrastructure/memoryEmailSender');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const NOW = new Date(at('08:00'));

const ORGANIZER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const COLLEAGUE_ID = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const OTHER_ID = 'ffffffff-ffff-4fff-8fff-ffffffffffff';
const ROOM_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const DESK_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const BOOKING_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function memberDirectoryFromRepo(memberRepository) {
  return {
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
  };
}

describe('meeting-room invitations', () => {
  let app;
  let organizerToken;
  let colleagueToken;
  let bookingRepository;
  let inviteeRepository;
  let emailSender;
  let memberRepository;

  beforeAll(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: ORGANIZER_ID,
        email: 'ada@cowork.local',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Ada',
        lastName: 'Lovelace',
      }),
      new Member({
        id: COLLEAGUE_ID,
        email: 'grace@cowork.local',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Grace',
        lastName: 'Hopper',
      }),
      new Member({
        id: OTHER_ID,
        email: 'alan@cowork.local',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Alan',
        lastName: 'Turing',
      }),
    ]);
    bookingRepository = createInMemoryBookingRepository();
    inviteeRepository = createInMemoryBookingInviteeRepository();
    emailSender = createMemoryEmailSender();

    app = buildApp({
      emailSender,
      identity: { memberRepository },
      booking: {
        bookingRepository,
        inviteeRepository,
        memberDirectory: memberDirectoryFromRepo(memberRepository),
        spaceDirectory: {
          async findById(id) {
            if (id === ROOM_ID) {
              return {
                id: ROOM_ID,
                name: 'Salle Gamma',
                isArchived: false,
                spaceType: 'MEETING_ROOM',
              };
            }
            if (id === DESK_ID) {
              return { id: DESK_ID, name: 'Poste 01', isArchived: false, spaceType: 'DESK' };
            }
            return null;
          },
        },
        now: () => NOW,
      },
    });
    await app.ready();
    organizerToken = app.jwt.sign({ sub: ORGANIZER_ID, role: 'MEMBER' });
    colleagueToken = app.jwt.sign({ sub: COLLEAGUE_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  beforeEach(() => {
    emailSender.clear?.();
    if (Array.isArray(emailSender.sent)) emailSender.sent.length = 0;
  });

  it('lists active colleagues excluding the current member', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/members/directory',
      headers: { authorization: `Bearer ${organizerToken}` },
    });
    expect(res.statusCode).toBe(200);
    const ids = res.json().map((member) => member.id);
    expect(ids).toEqual(expect.arrayContaining([COLLEAGUE_ID, OTHER_ID]));
    expect(ids).not.toContain(ORGANIZER_ID);
    expect(res.json()[0]).toEqual(
      expect.objectContaining({ id: expect.any(String), firstName: expect.anything() }),
    );
    expect(res.json()[0].email).toBeUndefined();
  });

  it('emails invitees when a room is booked, without creating their bookings', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: { authorization: `Bearer ${organizerToken}` },
      payload: {
        spaceId: ROOM_ID,
        startsAt: at('10:00'),
        endsAt: at('11:00'),
        inviteeIds: [COLLEAGUE_ID],
      },
    });
    expect(res.statusCode).toBe(201);
    const bookingId = res.json().id;
    expect(await inviteeRepository.findMemberIds(bookingId)).toEqual([COLLEAGUE_ID]);

    const colleagueBookings = await bookingRepository.findByMemberId(COLLEAGUE_ID);
    expect(colleagueBookings).toHaveLength(0);

    const inviteMail = emailSender.sent.find((mail) => mail.to === 'grace@cowork.local');
    expect(inviteMail).toBeTruthy();
    expect(inviteMail.subject).toMatch(/Invitation/);
    expect(inviteMail.text).toContain('Salle Gamma');
    expect(inviteMail.text).toContain('Ada Lovelace');
    expect(inviteMail.text).toMatch(/ne crée pas de réservation/i);
  });

  it('rejects invitations on a desk booking', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/bookings',
      headers: { authorization: `Bearer ${organizerToken}` },
      payload: {
        spaceId: DESK_ID,
        startsAt: at('14:00'),
        endsAt: at('15:00'),
        inviteeIds: [COLLEAGUE_ID],
      },
    });
    expect(res.statusCode).toBe(422);
    expect(res.json().code).toBe('INVITATIONS_ONLY_FOR_MEETING_ROOMS');
  });

  it('lets the organizer invite later and emails a reschedule or cancel to invitees', async () => {
    await bookingRepository.save(
      Booking.book({
        id: BOOKING_ID,
        memberId: ORGANIZER_ID,
        spaceId: ROOM_ID,
        timeSlot: TimeSlot.create({ start: at('16:00'), end: at('17:00') }),
        now: NOW,
      }),
    );

    const inviteRes = await app.inject({
      method: 'POST',
      url: `/bookings/${BOOKING_ID}/invitations`,
      headers: { authorization: `Bearer ${organizerToken}` },
      payload: { inviteeIds: [COLLEAGUE_ID, OTHER_ID] },
    });
    expect(inviteRes.statusCode).toBe(200);
    expect(inviteRes.json().invitedCount).toBe(2);

    const forbidden = await app.inject({
      method: 'POST',
      url: `/bookings/${BOOKING_ID}/invitations`,
      headers: { authorization: `Bearer ${colleagueToken}` },
      payload: { inviteeIds: [OTHER_ID] },
    });
    expect(forbidden.statusCode).toBe(403);

    emailSender.sent.length = 0;
    const moveRes = await app.inject({
      method: 'PATCH',
      url: `/bookings/${BOOKING_ID}`,
      headers: { authorization: `Bearer ${organizerToken}` },
      payload: { startsAt: at('17:00'), endsAt: at('18:00') },
    });
    expect(moveRes.statusCode).toBe(200);
    const movedMails = emailSender.sent.filter((mail) => /déplacée/i.test(mail.text));
    expect(movedMails.map((mail) => mail.to).sort()).toEqual(
      ['alan@cowork.local', 'grace@cowork.local'].sort(),
    );

    emailSender.sent.length = 0;
    const cancelRes = await app.inject({
      method: 'DELETE',
      url: `/bookings/${BOOKING_ID}`,
      headers: { authorization: `Bearer ${organizerToken}` },
    });
    expect(cancelRes.statusCode).toBe(200);
    const cancelMails = emailSender.sent.filter((mail) =>
      /avait invité a été annulée/i.test(mail.text),
    );
    expect(cancelMails).toHaveLength(2);
  });
});
