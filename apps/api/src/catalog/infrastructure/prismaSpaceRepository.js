const { Space } = require('../domain/space');
const { Equipment } = require('../domain/equipment');

const withEquipment = { spaceEquipment: { include: { equipment: true } } };

function toDomain(row) {
  return new Space({
    id: row.id,
    name: row.name,
    spaceType: row.spaceType,
    capacity: row.capacity,
    isArchived: row.isArchived,
    equipment: row.spaceEquipment.map(
      ({ equipment }) => new Equipment({ id: equipment.id, label: equipment.label }),
    ),
  });
}

function createPrismaSpaceRepository(prisma) {
  return {
    async findAll({ spaceType, includeArchived = false } = {}) {
      const rows = await prisma.space.findMany({
        // Prisma ignores undefined filters
        where: { spaceType, isArchived: includeArchived ? undefined : false },
        include: withEquipment,
        orderBy: [{ spaceType: 'asc' }, { name: 'asc' }],
      });
      return rows.map(toDomain);
    },
    async findById(id) {
      const row = await prisma.space.findUnique({ where: { id }, include: withEquipment });
      return row ? toDomain(row) : null;
    },
  };
}

module.exports = { createPrismaSpaceRepository };
