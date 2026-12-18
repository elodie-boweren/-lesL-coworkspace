const { randomUUID } = require('node:crypto');
const { EmailAddress } = require('../domain/emailAddress');
const {
  PASSWORD_RESET_REQUESTED,
  passwordResetRequested,
} = require('../domain/events');

function createRequestPasswordReset({
  memberRepository,
  authTokenRepository,
  tokenGenerator,
  eventBus,
  webAppUrl,
  passwordResetTtlMs,
  now = () => new Date(),
  logger = console,
}) {
  return async function requestPasswordReset({ email } = {}) {
    let emailAddress;
    try {
      emailAddress = EmailAddress.create(email);
    } catch {
      // Anti-enumeration: invalid emails look like a successful request.
      return;
    }

    const member = await memberRepository.findByEmail(emailAddress);
    if (!member) return;

    const { raw, hash } = tokenGenerator.generate();
    await authTokenRepository.create({
      id: randomUUID(),
      memberId: member.id,
      purpose: 'PASSWORD_RESET',
      tokenHash: hash,
      expiresAt: new Date(now().getTime() + passwordResetTtlMs),
      usedAt: null,
    });

    const resetUrl = `${webAppUrl}/reinitialiser-mot-de-passe?token=${encodeURIComponent(raw)}`;

    try {
      await eventBus.publish(
        PASSWORD_RESET_REQUESTED,
        passwordResetRequested({
          memberId: member.id,
          email: member.email.value,
          firstName: member.firstName,
          lastName: member.lastName,
          resetUrl,
        }),
      );
    } catch (err) {
      logger.error({ err }, 'PasswordResetRequested handlers failed');
    }
  };
}

module.exports = { createRequestPasswordReset };
