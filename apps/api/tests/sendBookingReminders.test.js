const {
  createSendBookingReminders,
} = require('../src/booking/application/sendBookingReminders');
const { Booking } = require('../src/booking/domain/booking');
const { TimeSlot } = require('../src/booking/domain/timeSlot');
const { bookingReminderEmail } = require('../src/notification/application/mailTemplates');

const at = (time, day) => `${day}T${time}:00+01:00`;

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SPACE_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/**
 * NT-A06: job that emails members ~24h before a confirmed booking starts.
 * Uses the existing French `bookingReminderEmail` template.
 */
describe('SendBookingReminders (acceptance NT-A06)', () => {
  it('sends a reminder for bookings starting in about 24 hours', async () => {
    const now = new Date(at('10:00', '2027-03-14'));
    const tomorrow = Booking.book({
      id: 'soon',
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({
        start: at('10:00', '2027-03-15'),
        end: at('11:00', '2027-03-15'),
      }),
      now: new Date(at('08:00', '2027-03-01')),
    });
    const later = Booking.book({
      id: 'later',
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({
        start: at('10:00', '2027-03-20'),
        end: at('11:00', '2027-03-20'),
      }),
      now: new Date(at('08:00', '2027-03-01')),
    });

    const sent = [];
    const sendBookingReminders = createSendBookingReminders({
      bookingRepository: {
        async findConfirmedStartingBetween(from, to) {
          return [tomorrow, later].filter(
            (b) => b.timeSlot.start >= from && b.timeSlot.start < to,
          );
        },
      },
      memberDirectory: {
        async findById(id) {
          if (id !== MEMBER_ID) return null;
          return {
            id: MEMBER_ID,
            email: 'member@cowork.local',
            firstName: 'Ada',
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
      emailSender: {
        async send(mail) {
          sent.push(mail);
        },
      },
      reminderLog: {
        async wasSent() {
          return false;
        },
        async markSent() {},
      },
      now: () => now,
    });

    const result = await sendBookingReminders();

    expect(result.sentCount).toBe(1);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: 'member@cowork.local',
      subject: bookingReminderEmail({
        to: 'member@cowork.local',
        spaceName: 'Poste 01',
        startsAt: tomorrow.timeSlot.start,
        endsAt: tomorrow.timeSlot.end,
      }).subject,
    });
  });

  it('does not send twice for the same booking', async () => {
    const now = new Date(at('10:00', '2027-03-14'));
    const tomorrow = Booking.book({
      id: 'soon',
      memberId: MEMBER_ID,
      spaceId: SPACE_ID,
      timeSlot: TimeSlot.create({
        start: at('10:00', '2027-03-15'),
        end: at('11:00', '2027-03-15'),
      }),
      now: new Date(at('08:00', '2027-03-01')),
    });

    const sent = [];
    const sendBookingReminders = createSendBookingReminders({
      bookingRepository: {
        async findConfirmedStartingBetween() {
          return [tomorrow];
        },
      },
      memberDirectory: {
        async findById() {
          return { id: MEMBER_ID, email: 'member@cowork.local', accountStatus: 'ACTIVE' };
        },
      },
      spaceDirectory: {
        async findById() {
          return { id: SPACE_ID, name: 'Poste 01', isArchived: false };
        },
      },
      emailSender: {
        async send(mail) {
          sent.push(mail);
        },
      },
      reminderLog: {
        async wasSent(bookingId) {
          return bookingId === 'soon';
        },
        async markSent() {},
      },
      now: () => now,
    });

    const result = await sendBookingReminders();
    expect(result.sentCount).toBe(0);
    expect(sent).toHaveLength(0);
  });
});
