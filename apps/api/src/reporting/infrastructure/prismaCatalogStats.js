/** Read-only catalog stats for the admin dashboard. */
function createPrismaCatalogStats(prisma) {
  return {
    async countBookableSpaces() {
      return prisma.space.count({ where: { isArchived: false } });
    },
  };
}

module.exports = { createPrismaCatalogStats };
