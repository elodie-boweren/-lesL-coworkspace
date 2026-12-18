const { InvalidCredentialsError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

/**
 * GetCurrentMember — profile for the authenticated JWT subject.
 */
function createGetCurrentMember({ memberRepository }) {
  return async function getCurrentMember({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new InvalidCredentialsError();

    return toMemberProfile(member);
  };
}

module.exports = { createGetCurrentMember };
