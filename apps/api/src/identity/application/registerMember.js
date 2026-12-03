const { randomUUID } = require('node:crypto');
const { Member } = require('../domain/member');
const { EmailAddress } = require('../domain/emailAddress');
const { EmailAlreadyUsedError } = require('../domain/errors');
const { MEMBER_REGISTERED, memberRegistered } = require('../domain/events');

function createRegisterMember({
  memberRepository,
  authTokenRepository,
  passwordHasher,
  tokenGenerator,
  eventBus,
  webAppUrl,
  verificationTtlMs,
  now = () => new Date(),
  logger = console,
}) {
  return async function registerMember({ email, password, firstName, lastName }) {
    const emailAddress = EmailAddress.create(email);

    if (await memberRepository.findByEmail(emailAddress)) {
      throw new EmailAlreadyUsedError();
    }

    const member = Member.register({
      id: randomUUID(),
      email: emailAddress,
      passwordHash: await passwordHasher.hash(password),
      firstName,
      lastName,
    });
    await memberRepository.create(member);

    const { raw, hash } = tokenGenerator.generate();
    await authTokenRepository.create({
      id: randomUUID(),
      memberId: member.id,
      purpose: 'EMAIL_VERIFICATION',
      tokenHash: hash,
      expiresAt: new Date(now().getTime() + verificationTtlMs),
      usedAt: null,
    });

    const verificationUrl = `${webAppUrl}/verify-email?token=${encodeURIComponent(raw)}`;

    // Email failure must not cancel a registration that is already persisted.
    try {
      await eventBus.publish(
        MEMBER_REGISTERED,
        memberRegistered({
          memberId: member.id,
          email: emailAddress.value,
          firstName,
          lastName,
          verificationUrl,
        }),
      );
    } catch (err) {
      logger.error({ err }, 'MemberRegistered handlers failed');
    }

    return { memberId: member.id };
  };
}

module.exports = { createRegisterMember };
