const { InvalidCredentialsError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

/**
 * UpdateProfile — first name, last name, phone for the authenticated member.
 */
function createUpdateProfile({ memberRepository }) {
  return async function updateProfile({ memberId, firstName, lastName, phone } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new InvalidCredentialsError();

    member.updateProfile({ firstName, lastName, phone });
    await memberRepository.update(member);

    return toMemberProfile(member);
  };
}

module.exports = { createUpdateProfile };
