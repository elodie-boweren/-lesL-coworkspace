function createInMemoryEquipmentRepository(initialEquipment = []) {
  const items = new Map(initialEquipment.map((e) => [e.id, e]));
  /** @type {Set<string>} equipment ids currently attached to at least one space */
  const attachedIds = new Set();

  return {
    async findAll() {
      return [...items.values()].sort((a, b) => a.label.localeCompare(b.label));
    },
    async findById(id) {
      return items.get(id) ?? null;
    },
    async findByLabel(label) {
      return [...items.values()].find((e) => e.label === label) ?? null;
    },
    async create(equipment) {
      items.set(equipment.id, equipment);
    },
    async update(equipment) {
      items.set(equipment.id, equipment);
    },
    async delete(id) {
      items.delete(id);
      attachedIds.delete(id);
    },
    async isAttachedToAnySpace(id) {
      return attachedIds.has(id);
    },
    /** Test helper: mark equipment as linked to a space. */
    markAttached(id) {
      attachedIds.add(id);
    },
    markDetached(id) {
      attachedIds.delete(id);
    },
  };
}

module.exports = { createInMemoryEquipmentRepository };
