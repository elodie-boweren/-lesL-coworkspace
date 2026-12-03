/**
 * Prisma implementation of the AuthTokenRepository port (table auth_tokens).
 */
function createPrismaAuthTokenRepository(prisma) {
  const toRecord = (row) => ({
    id: row.id,
    memberId: row.memberId,
    purpose: row.purpose,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    usedAt: row.usedAt,
  });

  return {
    async create(token) {
      await prisma.authToken.create({
        data: {
          id: token.id,
          memberId: token.memberId,
          purpose: token.purpose,
          tokenHash: token.tokenHash,
          expiresAt: token.expiresAt,
          usedAt: token.usedAt,
        },
      });
    },

    async findByHash(tokenHash, purpose) {
      const row = await prisma.authToken.findFirst({ where: { tokenHash, purpose } });
      return row ? toRecord(row) : null;
    },

    async markUsed(id, usedAt) {
      await prisma.authToken.update({ where: { id }, data: { usedAt } });
    },
  };
}

module.exports = { createPrismaAuthTokenRepository };
