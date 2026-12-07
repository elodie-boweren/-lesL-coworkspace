const { EquipmentNotFoundError, EquipmentLabelTakenError } = require('../domain/errors');

function createUpdateEquipment({ equipmentRepository }) {
  return async function updateEquipment({ equipmentId, label }) {
    const equipment = await equipmentRepository.findById(equipmentId);
    if (!equipment) throw new EquipmentNotFoundError();

    equipment.rename(label);
    const existing = await equipmentRepository.findByLabel(equipment.label);
    if (existing && existing.id !== equipment.id) throw new EquipmentLabelTakenError();

    await equipmentRepository.update(equipment);
    return equipment;
  };
}

module.exports = { createUpdateEquipment };
