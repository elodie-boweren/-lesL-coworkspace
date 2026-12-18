const { SpaceNotFoundError } = require('../domain/errors');

function createClearSpacePhoto({ spaceRepository, spacePhotoStorage }) {
  return async function clearSpacePhoto({ spaceId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();

    const previousUrl = space.photoUrl;
    space.clearPhoto();
    await spaceRepository.update(space);

    if (previousUrl) {
      await spacePhotoStorage.remove(previousUrl);
    }

    return space;
  };
}

module.exports = { createClearSpacePhoto };
