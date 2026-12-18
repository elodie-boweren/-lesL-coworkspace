const { randomUUID } = require('node:crypto');
const { Equipment } = require('../domain/equipment');
const { EquipmentLabelTakenError } = require('../domain/errors');

function createCreateEquipment({ equipmentRepository }) {
  return async function createEquipment({ label }) {
    const equipment = Equipment.create({ id: randomUUID(), label });
    if (await equipmentRepository.findByLabel(equipment.label)) {
      throw new EquipmentLabelTakenError();
    }
    await equipmentRepository.create(equipment);
    return equipment;
  };
}

module.exports = { createCreateEquipment };
