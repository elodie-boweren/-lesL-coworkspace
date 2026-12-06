const { bookingConfirmationEmail } = require('./mailTemplates');

/**
 * BookingConfirmed → confirmation email to the member.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 */
function createOnBookingConfirmed({ emailSender }) {
  /**
   * @param {{
   *   email: string,
   *   memberName?: string,
   *   spaceName: string,
   *   startsAt: Date|string,
   *   endsAt: Date|string,
   * }} event
   */
  return async function onBookingConfirmed(event) {
    const mail = bookingConfirmationEmail({
      to: event.email,
      memberName: event.memberName,
      spaceName: event.spaceName,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
    });

    await emailSender.send(mail);
  };
}

module.exports = { createOnBookingConfirmed };
