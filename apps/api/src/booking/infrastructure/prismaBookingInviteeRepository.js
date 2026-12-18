function createPrismaBookingInviteeRepository(prisma) {
  return {
    async findMemberIds(bookingId) {
      const rows = await prisma.bookingInvitee.findMany({
        where: { bookingId },
        select: { memberId: true },
        orderBy: { invitedAt: 'asc' },
      });
      return rows.map((row) => row.memberId);
    },

    async add(bookingId, memberIds) {
      if (!memberIds.length) return;
      await prisma.bookingInvitee.createMany({
        data: memberIds.map((memberId) => ({ bookingId, memberId })),
        skipDuplicates: true,
      });
    },
  };
}

module.exports = { createPrismaBookingInviteeRepository };
