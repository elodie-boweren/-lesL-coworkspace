/** Read-only booking rows for the admin PDF export. */
function createPrismaBookingExport(prisma) {
  return {
    async listAll() {
      const rows = await prisma.booking.findMany({
        include: {
          member: { select: { email: true, firstName: true, lastName: true } },
          space: { select: { name: true } },
        },
        orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
      });

      return rows.map((row) => ({
        id: row.id,
        startsAt: row.startsAt,
        endsAt: row.endsAt,
        status: row.status,
        title: row.title,
        spaceName: row.space?.name ?? '—',
        memberEmail: row.member?.email ?? '—',
        memberFirstName: row.member?.firstName ?? null,
        memberLastName: row.member?.lastName ?? null,
      }));
    },
  };
}

module.exports = { createPrismaBookingExport };
