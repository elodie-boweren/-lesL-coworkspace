const { passwordResetEmail } = require('./mailTemplates');

/**
 * PasswordResetRequested → reset link to the member.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 */
function createOnPasswordResetRequested({ emailSender }) {
  /**
   * @param {{ email: string, memberName?: string, resetUrl: string }} event
   */
  return async function onPasswordResetRequested(event) {
    if (!event.resetUrl) {
      throw new Error('PasswordResetRequested event missing resetUrl');
    }

    const mail = passwordResetEmail({
      to: event.email,
      memberName: event.memberName,
      resetUrl: event.resetUrl,
    });

    await emailSender.send(mail);
  };
}

module.exports = {
  createOnPasswordResetRequested,
};
