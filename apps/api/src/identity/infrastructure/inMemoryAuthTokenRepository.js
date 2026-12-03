/**
 * In-memory AuthTokenRepository (tests only, no database).
 */
function createInMemoryAuthTokenRepository() {
  /** @type {Map<string, import('../domain/ports').AuthTokenRecord>} id -> record */
  const rows = new Map();

  return {
    async create(token) {
      rows.set(token.id, { ...token });
    },

    async findByHash(tokenHash, purpose) {
      for (const row of rows.values()) {
        if (row.tokenHash === tokenHash && row.purpose === purpose) return { ...row };
      }
      return null;
    },

    async markUsed(id, usedAt) {
      const row = rows.get(id);
      if (!row) throw new Error(`AuthToken ${id} not found`);
      rows.set(id, { ...row, usedAt });
    },

    /** Test helper: inspect stored tokens (e.g. check no raw token is stored). */
    all() {
      return [...rows.values()].map((row) => ({ ...row }));
    },
  };
}

module.exports = { createInMemoryAuthTokenRepository };
