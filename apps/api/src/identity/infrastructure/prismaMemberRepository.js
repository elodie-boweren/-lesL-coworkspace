const { Member } = require('../domain/member');

function toDomain(row) {
  return new Member({
    id: row.id,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role,
    accountStatus: row.accountStatus,
    firstName: row.firstName,
    lastName: row.lastName,
    phone: row.phone,
    photoUrl: row.photoUrl,
  });
}

function createPrismaMemberRepository(prisma) {
  return {
    async findById(id) {
      const row = await prisma.member.findUnique({ where: { id } });
      return row ? toDomain(row) : null;
    },
    async findByEmail(email) {
      const row = await prisma.member.findUnique({ where: { email: email.value } });
      return row ? toDomain(row) : null;
    },
    async create(m) {
      await prisma.member.create({
        data: {
          id: m.id,
          email: m.email.value,
          passwordHash: m.passwordHash,
          role: m.role,
          accountStatus: m.accountStatus,
          firstName: m.firstName,
          lastName: m.lastName,
          phone: m.phone,
          photoUrl: m.photoUrl,
        },
      });
    },
    async update(m) {
      await prisma.member.update({
        where: { id: m.id },
        data: {
          accountStatus: m.accountStatus,
          firstName: m.firstName,
          lastName: m.lastName,
          phone: m.phone,
          photoUrl: m.photoUrl,
          passwordHash: m.passwordHash,
        },
      });
    },
    async findByAccountStatus(accountStatus) {
      const rows = await prisma.member.findMany({
        where: { accountStatus },
        orderBy: { email: 'asc' },
      });
      return rows.map(toDomain);
    },
    async findAll() {
      const rows = await prisma.member.findMany({ orderBy: { email: 'asc' } });
      return rows.map(toDomain);
    },
  };
}

module.exports = { createPrismaMemberRepository };
