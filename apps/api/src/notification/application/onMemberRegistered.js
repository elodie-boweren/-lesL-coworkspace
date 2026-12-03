const { emailVerificationEmail } = require('./mailTemplates');

/**
 * MemberRegistered → verification link to the new member.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 */
function createOnMemberRegistered({ emailSender }) {
  /**
   * @param {{ email: string, memberName?: string, verificationUrl: string }} event
   */
  return async function onMemberRegistered(event) {
    if (!event.verificationUrl) {
      throw new Error('MemberRegistered event missing verificationUrl');
    }

    const mail = emailVerificationEmail({
      to: event.email,
      memberName: event.memberName,
      verificationUrl: event.verificationUrl,
    });

    await emailSender.send(mail);
  };
}

module.exports = {
  createOnMemberRegistered,
};
