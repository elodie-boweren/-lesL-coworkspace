const { MemberNotFoundError } = require('../domain/errors');

/**
 * ReactivateMember — admin turns INACTIVE back into ACTIVE.
 */
function createReactivateMember({ memberRepository }) {
  return async function reactivateMember({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();

    member.reactivate();
    await memberRepository.update(member);
    return member;
  };
}

module.exports = { createReactivateMember };
