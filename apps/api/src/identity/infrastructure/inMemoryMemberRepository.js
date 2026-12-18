const { Member } = require('../domain/member');
const { EmailAlreadyUsedError } = require('../domain/errors');

/**
 * In-memory MemberRepository (tests only, no database).
 * Stores plain snapshots and rebuilds a new Member on each read,
 * so a change is only "saved" when update() is called — like a real DB.
 */
function createInMemoryMemberRepository(initialMembers = []) {
  /** @type {Map<string, object>} id -> snapshot */
  const rows = new Map();

  const toRow = (member) => ({
    id: member.id,
    email: member.email.value,
    passwordHash: member.passwordHash,
    role: member.role,
    accountStatus: member.accountStatus,
    firstName: member.firstName,
    lastName: member.lastName,
    phone: member.phone ?? null,
    photoUrl: member.photoUrl ?? null,
  });
  const toDomain = (row) => new Member({ ...row });

  const repository = {
    async findById(id) {
      const row = rows.get(id);
      return row ? toDomain(row) : null;
    },

    async findByEmail(email) {
      for (const row of rows.values()) {
        if (row.email === email.value) return toDomain(row);
      }
      return null;
    },

    async create(member) {
      // Mimics the @unique constraint on members.email
      for (const row of rows.values()) {
        if (row.email === member.email.value) throw new EmailAlreadyUsedError();
      }
      rows.set(member.id, toRow(member));
    },

    async update(member) {
      if (!rows.has(member.id)) throw new Error(`Member ${member.id} not found`);
      rows.set(member.id, toRow(member));
    },

    async findByAccountStatus(accountStatus) {
      return [...rows.values()].filter((row) => row.accountStatus === accountStatus).map(toDomain);
    },

    async findAll() {
      return [...rows.values()].map(toDomain);
    },

    /** Test helper: list everything currently stored. */
    all() {
      return [...rows.values()].map(toDomain);
    },
  };

  initialMembers.forEach((m) => rows.set(m.id, toRow(m)));
  return repository;
}

module.exports = { createInMemoryMemberRepository };
