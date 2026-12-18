const { AccountStatus } = require('../../identity/domain/accountStatus');
const { bookingReminderEmail } = require('../../notification/application/mailTemplates');

const MS_PER_HOUR = 60 * 60 * 1000;

/**
 * SendBookingReminders — NT-A06 / 24h reminder job.
 * Read-only query for confirmed bookings starting in [now+24h, now+25h), then email once.
 */
function createSendBookingReminders({
  bookingRepository,
  memberDirectory,
  spaceDirectory,
  emailSender,
  reminderLog,
  now = () => new Date(),
  logger,
}) {
  return async function sendBookingReminders() {
    const current = now();
    const from = new Date(current.getTime() + 24 * MS_PER_HOUR);
    const to = new Date(current.getTime() + 25 * MS_PER_HOUR);

    const bookings = await bookingRepository.findConfirmedStartingBetween(from, to);
    let sentCount = 0;

    for (const booking of bookings) {
      if (await reminderLog.wasSent(booking.id)) continue;

      const member = await memberDirectory.findById(booking.memberId);
      if (!member?.email || member.accountStatus !== AccountStatus.ACTIVE) continue;

      const space = await spaceDirectory.findById(booking.spaceId);
      if (!space) continue;

      const mail = bookingReminderEmail({
        to: member.email,
        memberName: member.firstName,
        spaceName: space.name,
        startsAt: booking.timeSlot.start,
        endsAt: booking.timeSlot.end,
      });

      try {
        await emailSender.send(mail);
        await reminderLog.markSent(booking.id, member.id);
        sentCount += 1;
      } catch (error) {
        logger?.error?.(
          { err: error, bookingId: booking.id },
          'Failed to send booking reminder',
        );
      }
    }

    return { sentCount };
  };
}

module.exports = { createSendBookingReminders };
