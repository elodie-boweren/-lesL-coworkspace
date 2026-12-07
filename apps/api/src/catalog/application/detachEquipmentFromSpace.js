const { SpaceNotFoundError } = require('../domain/errors');

function createDetachEquipmentFromSpace({ spaceRepository }) {
  return async function detachEquipmentFromSpace({ spaceId, equipmentId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();

    space.detachEquipment(equipmentId);
    await spaceRepository.detachEquipment(space.id, equipmentId);
    return space;
  };
}

module.exports = { createDetachEquipmentFromSpace };
