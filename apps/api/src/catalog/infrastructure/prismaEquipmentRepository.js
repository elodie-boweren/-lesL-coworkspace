const { Equipment } = require('../domain/equipment');

function createPrismaEquipmentRepository(prisma) {
  return {
    async findAll() {
      const rows = await prisma.equipment.findMany({ orderBy: { label: 'asc' } });
      return rows.map((row) => new Equipment({ id: row.id, label: row.label }));
    },
  };
}
module.exports = { createPrismaEquipmentRepository };
