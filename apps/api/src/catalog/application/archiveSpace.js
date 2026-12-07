const { SpaceNotFoundError } = require('../domain/errors');

function createArchiveSpace({ spaceRepository }) {
  return async function archiveSpace({ spaceId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();
    space.archive();
    await spaceRepository.update(space);
    return space;
  };
}

module.exports = { createArchiveSpace };
