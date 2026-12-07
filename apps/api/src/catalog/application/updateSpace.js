const { SpaceNotFoundError, SpaceNameTakenError } = require('../domain/errors');

function createUpdateSpace({ spaceRepository }) {
  return async function updateSpace({ spaceId, name, capacity }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();

    if (name !== undefined) {
      const trimmed = name.trim();
      const existing = await spaceRepository.findByName(trimmed);
      if (existing && existing.id !== space.id) throw new SpaceNameTakenError();
    }

    space.update({ name, capacity });
    await spaceRepository.update(space);
    return space;
  };
}

module.exports = { createUpdateSpace };
