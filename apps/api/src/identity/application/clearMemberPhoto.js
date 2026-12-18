const { MemberNotFoundError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

/**
 * ClearMemberPhoto — admin removes a member photo (e.g. offensive content).
 */
function createClearMemberPhoto({ memberRepository, memberPhotoStorage }) {
  return async function clearMemberPhoto({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();

    const previousUrl = member.photoUrl;
    member.clearPhoto();
    await memberRepository.update(member);

    if (previousUrl) {
      await memberPhotoStorage.remove(previousUrl);
    }

    return toMemberProfile(member);
  };
}

module.exports = { createClearMemberPhoto };
