const { MemberNotFoundError } = require('../domain/errors');

/**
 * DeactivateMember — admin turns ACTIVE into INACTIVE.
 */
function createDeactivateMember({ memberRepository }) {
  return async function deactivateMember({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();

    member.deactivate();
    await memberRepository.update(member);
    return member;
  };
}

module.exports = { createDeactivateMember };
