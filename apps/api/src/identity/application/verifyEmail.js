const { InvalidTokenError } = require('../domain/errors');
const { MEMBER_EMAIL_VERIFIED, memberEmailVerified } = require('../domain/events');

function createVerifyEmail({
  memberRepository,
  authTokenRepository,
  tokenGenerator,
  eventBus,
  now = () => new Date(),
  logger = console,
}) {
  return async function verifyEmail({ token }) {
    const record = await authTokenRepository.findByHash(
      tokenGenerator.hash(token),
      'EMAIL_VERIFICATION',
    );
    if (!record || record.usedAt || record.expiresAt <= now()) {
      throw new InvalidTokenError(); // ID-04: single-use + expiring
    }

    const member = await memberRepository.findById(record.memberId);
    if (!member) throw new InvalidTokenError();

    member.verifyEmail();
    await memberRepository.update(member);
    await authTokenRepository.markUsed(record.id, now());

    try {
      await eventBus.publish(
        MEMBER_EMAIL_VERIFIED,
        memberEmailVerified({
          memberId: member.id,
          email: member.email.value,
          firstName: member.firstName,
          lastName: member.lastName,
        }),
      );
    } catch (err) {
      logger.error({ err }, 'MemberEmailVerified handlers failed');
    }
  };
}

module.exports = { createVerifyEmail };
