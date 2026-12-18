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
    photoUrl: row.photoUrl,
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
    async findByName(name) {
      const row = await prisma.space.findUnique({ where: { name }, include: withEquipment });
      return row ? toDomain(row) : null;
    },
    async create(space) {
      await prisma.space.create({
        data: {
          id: space.id,
          name: space.name,
          spaceType: space.spaceType,
          capacity: space.capacity.value,
          isArchived: space.isArchived,
          photoUrl: space.photoUrl,
        },
      });
    },
    async update(space) {
      await prisma.space.update({
        where: { id: space.id },
        data: {
          name: space.name,
          capacity: space.capacity.value,
          isArchived: space.isArchived,
          photoUrl: space.photoUrl,
        },
      });
    },
    async attachEquipment(spaceId, equipmentId) {
      await prisma.spaceEquipment.create({ data: { spaceId, equipmentId } });
    },
    async detachEquipment(spaceId, equipmentId) {
      await prisma.spaceEquipment.delete({
        where: { spaceId_equipmentId: { spaceId, equipmentId } },
      });
    },
  };
}

module.exports = { createPrismaSpaceRepository };
