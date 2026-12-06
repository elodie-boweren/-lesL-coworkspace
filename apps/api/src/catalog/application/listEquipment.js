function createListEquipment({ equipmentRepository }) {
  return async function listEquipment() {
    return equipmentRepository.findAll();
  };
}

module.exports = { createListEquipment };
