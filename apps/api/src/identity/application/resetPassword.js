const { InvalidTokenError } = require('../domain/errors');

function createResetPassword({
  memberRepository,
  authTokenRepository,
  passwordHasher,
  tokenGenerator,
  now = () => new Date(),
}) {
  return async function resetPassword({ token, password } = {}) {
    if (!token || typeof password !== 'string') {
      throw new InvalidTokenError();
    }

    const record = await authTokenRepository.findByHash(
      tokenGenerator.hash(token),
      'PASSWORD_RESET',
    );
    if (!record || record.usedAt || record.expiresAt <= now()) {
      throw new InvalidTokenError(); // ID-04: single-use + expiring
    }

    const member = await memberRepository.findById(record.memberId);
    if (!member) throw new InvalidTokenError();

    member.passwordHash = await passwordHasher.hash(password);
    await memberRepository.update(member);
    await authTokenRepository.markUsed(record.id, now());
  };
}

module.exports = { createResetPassword };
