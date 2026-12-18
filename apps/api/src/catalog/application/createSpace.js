const { randomUUID } = require('node:crypto');
const { Space } = require('../domain/space');
const { SpaceNameTakenError, EquipmentNotFoundError } = require('../domain/errors');

function createCreateSpace({ spaceRepository, equipmentRepository }) {
  return async function createSpace({ name, spaceType, capacity, equipmentIds = [] }) {
    if (await spaceRepository.findByName(name.trim())) {
      throw new SpaceNameTakenError();
    }

    const space = Space.create({ id: randomUUID(), name, spaceType, capacity });

    const equipment = [];
    for (const equipmentId of equipmentIds) {
      const item = await equipmentRepository.findById(equipmentId);
      if (!item) throw new EquipmentNotFoundError();
      space.attachEquipment(item);
      equipment.push(item);
    }

    await spaceRepository.create(space);
    for (const item of equipment) {
      await spaceRepository.attachEquipment(space.id, item.id);
    }

    return space;
  };
}

module.exports = { createCreateSpace };
