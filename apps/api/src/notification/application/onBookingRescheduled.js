const { bookingModificationAcceptedEmail } = require('./mailTemplates');

/**
 * BookingRescheduled → modification-accepted email to the member.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 */
function createOnBookingRescheduled({ emailSender }) {
  /**
   * @param {{
   *   email: string,
   *   memberName?: string,
   *   spaceName: string,
   *   startsAt: Date|string,
   *   endsAt: Date|string,
   *   previousStartsAt: Date|string,
   *   previousEndsAt: Date|string,
   * }} event
   */
  return async function onBookingRescheduled(event) {
    const mail = bookingModificationAcceptedEmail({
      to: event.email,
      memberName: event.memberName,
      spaceName: event.spaceName,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
      previousStartsAt: event.previousStartsAt,
      previousEndsAt: event.previousEndsAt,
    });

    await emailSender.send(mail);
  };
}

module.exports = { createOnBookingRescheduled };
