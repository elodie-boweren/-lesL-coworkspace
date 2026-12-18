const { SpaceNotFoundError, EquipmentNotFoundError } = require('../domain/errors');

function createAttachEquipmentToSpace({ spaceRepository, equipmentRepository }) {
  return async function attachEquipmentToSpace({ spaceId, equipmentId }) {
    const space = await spaceRepository.findById(spaceId);
    if (!space) throw new SpaceNotFoundError();

    const equipment = await equipmentRepository.findById(equipmentId);
    if (!equipment) throw new EquipmentNotFoundError();

    space.attachEquipment(equipment);
    await spaceRepository.attachEquipment(space.id, equipment.id);
    return space;
  };
}

module.exports = { createAttachEquipmentToSpace };
