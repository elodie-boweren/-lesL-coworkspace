const { newMemberPendingEmail } = require('./mailTemplates');

/**
 * MemberEmailVerified → notify admin(s) that a member awaits manual approval.
 *
 * @param {object} deps
 * @param {import('../domain/emailSender').EmailSender} deps.emailSender
 * @param {() => string[]} deps.getAdminEmails
 */
function createOnMemberEmailVerified({ emailSender, getAdminEmails }) {
  /**
   * @param {{ email: string, memberName?: string }} event
   */
  return async function onMemberEmailVerified(event) {
    const admins = getAdminEmails();
    if (!admins.length) {
      throw new Error('No admin recipients configured (set ADMIN_EMAILS in .env, comma-separated)');
    }

    const mail = newMemberPendingEmail({
      to: admins,
      memberEmail: event.email,
      memberName: event.memberName,
    });

    await emailSender.send(mail);
  };
}

/**
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string[]}
 */
function adminEmailsFromEnv(env = process.env) {
  const raw = env.ADMIN_EMAILS || '';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

module.exports = {
  createOnMemberEmailVerified,
  adminEmailsFromEnv,
};
