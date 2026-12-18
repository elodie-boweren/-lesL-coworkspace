const { SpaceNotFoundError } = require('../domain/errors');

function createUnarchiveSpace({ spaceRepository }) {
  return async function unarchiveSpace({ spaceId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();
    space.unarchive();
    await spaceRepository.update(space);
    return space;
  };
}

module.exports = { createUnarchiveSpace };
