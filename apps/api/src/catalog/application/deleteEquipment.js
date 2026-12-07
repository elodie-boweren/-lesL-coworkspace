const { EquipmentNotFoundError, EquipmentInUseError } = require('../domain/errors');

function createDeleteEquipment({ equipmentRepository }) {
  return async function deleteEquipment({ equipmentId }) {
    const equipment = await equipmentRepository.findById(equipmentId);
    if (!equipment) throw new EquipmentNotFoundError();
    if (await equipmentRepository.isAttachedToAnySpace(equipmentId)) {
      throw new EquipmentInUseError();
    }
    await equipmentRepository.delete(equipmentId);
  };
}

module.exports = { createDeleteEquipment };
