const { MemberNotFoundError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

/**
 * UpdateMemberProfile — admin edits another member's display fields.
 */
function createUpdateMemberProfile({ memberRepository }) {
  return async function updateMemberProfile({ memberId, firstName, lastName, phone } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();

    member.updateProfile({ firstName, lastName, phone });
    await memberRepository.update(member);

    return toMemberProfile(member);
  };
}

module.exports = { createUpdateMemberProfile };
