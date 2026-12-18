const { MemberNotFoundError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

/**
 * GetMember — admin read of one account (profile + photo).
 */
function createGetMember({ memberRepository }) {
  return async function getMember({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();
    return toMemberProfile(member);
  };
}

module.exports = { createGetMember };
