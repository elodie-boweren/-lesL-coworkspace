const { InvalidCredentialsError } = require('../domain/errors');
const { toMemberProfile } = require('./memberProfile');

function createSetMemberPhoto({ memberRepository, memberPhotoStorage }) {
  return async function setMemberPhoto({ memberId, mimeType, stream }) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new InvalidCredentialsError();

    const previousUrl = member.photoUrl;
    const photoUrl = await memberPhotoStorage.save({ memberId, mimeType, stream });
    member.setPhoto(photoUrl);
    await memberRepository.update(member);

    if (previousUrl && previousUrl !== photoUrl) {
      await memberPhotoStorage.remove(previousUrl);
    }

    return toMemberProfile(member);
  };
}

module.exports = { createSetMemberPhoto };
