const { Equipment } = require('../domain/equipment');

function createPrismaEquipmentRepository(prisma) {
  return {
    async findAll() {
      const rows = await prisma.equipment.findMany({ orderBy: { label: 'asc' } });
      return rows.map((row) => new Equipment({ id: row.id, label: row.label }));
    },
    async findById(id) {
      const row = await prisma.equipment.findUnique({ where: { id } });
      return row ? new Equipment({ id: row.id, label: row.label }) : null;
    },
    async findByLabel(label) {
      const row = await prisma.equipment.findUnique({ where: { label } });
      return row ? new Equipment({ id: row.id, label: row.label }) : null;
    },
    async create(equipment) {
      await prisma.equipment.create({ data: { id: equipment.id, label: equipment.label } });
    },
    async update(equipment) {
      await prisma.equipment.update({
        where: { id: equipment.id },
        data: { label: equipment.label },
      });
    },
    async delete(id) {
      await prisma.equipment.delete({ where: { id } });
    },
    async isAttachedToAnySpace(id) {
      const link = await prisma.spaceEquipment.findFirst({ where: { equipmentId: id } });
      return Boolean(link);
    },
  };
}

module.exports = { createPrismaEquipmentRepository };
