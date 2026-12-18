function createInMemorySpaceRepository(initialSpaces = [], equipmentRepository) {
  const spaces = new Map(initialSpaces.map((s) => [s.id, s]));

  return {
    async findAll({ spaceType, includeArchived = false } = {}) {
      return [...spaces.values()].filter(
        (s) => (!spaceType || s.spaceType === spaceType) && (includeArchived || !s.isArchived),
      );
    },
    async findById(id) {
      return spaces.get(id) ?? null;
    },
    async findByName(name) {
      return [...spaces.values()].find((s) => s.name === name) ?? null;
    },
    async create(space) {
      spaces.set(space.id, space);
    },
    async update(space) {
      spaces.set(space.id, space);
    },
    async attachEquipment(_spaceId, equipmentId) {
      equipmentRepository?.markAttached?.(equipmentId);
    },
    async detachEquipment(_spaceId, equipmentId) {
      const stillUsed = [...spaces.values()].some((s) =>
        s.equipment.some((e) => e.id === equipmentId),
      );
      if (!stillUsed) equipmentRepository?.markDetached?.(equipmentId);
    },
  };
}

module.exports = { createInMemorySpaceRepository };
