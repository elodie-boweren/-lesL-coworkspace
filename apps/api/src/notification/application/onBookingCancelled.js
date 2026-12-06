const { bookingCancellationEmail } = require('./mailTemplates');

/**
 * BookingCancelled → cancellation email to the member.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 */
function createOnBookingCancelled({ emailSender }) {
  /**
   * @param {{
   *   email: string,
   *   memberName?: string,
   *   spaceName: string,
   *   startsAt: Date|string,
   *   endsAt: Date|string,
   * }} event
   */
  return async function onBookingCancelled(event) {
    const mail = bookingCancellationEmail({
      to: event.email,
      memberName: event.memberName,
      spaceName: event.spaceName,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
    });

    await emailSender.send(mail);
  };
}

module.exports = { createOnBookingCancelled };
