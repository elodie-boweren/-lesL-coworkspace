function createInMemorySpaceRepository(initialSpaces = []) {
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
  };
}
module.exports = { createInMemorySpaceRepository };
