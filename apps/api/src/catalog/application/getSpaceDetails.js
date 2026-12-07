const { SpaceNotFoundError } = require('../domain/errors');

function createGetSpaceDetails({ spaceRepository }) {
  return async function getSpaceDetails({ spaceId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();
    return space;
  };
}
module.exports = { createGetSpaceDetails };
