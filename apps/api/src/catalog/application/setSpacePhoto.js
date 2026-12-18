const { SpaceNotFoundError } = require('../domain/errors');

function createSetSpacePhoto({ spaceRepository, spacePhotoStorage }) {
  return async function setSpacePhoto({ spaceId, mimeType, stream }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();

    const previousUrl = space.photoUrl;
    const photoUrl = await spacePhotoStorage.save({ spaceId, mimeType, stream });
    space.setPhoto(photoUrl);
    await spaceRepository.update(space);

    if (previousUrl && previousUrl !== photoUrl) {
      await spacePhotoStorage.remove(previousUrl);
    }

    return space;
  };
}

module.exports = { createSetSpacePhoto };
