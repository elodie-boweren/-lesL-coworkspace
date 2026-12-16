const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const DESK_COUNT = 50;

const EQUIPMENT_LABELS = ['Vidéoprojecteur', 'Écran', 'Tableau blanc', 'Visioconférence'];

// Meeting rooms aligned with the floor-plan wireframe (Alpha → Delta).
const MEETING_ROOMS = [
  { name: 'Salle Alpha', capacity: 8, equipment: ['Écran', 'Tableau blanc'] },
  { name: 'Salle Beta', capacity: 4, equipment: ['Tableau blanc'] },
  {
    name: 'Salle Gamma',
    capacity: 12,
    equipment: ['Vidéoprojecteur', 'Écran', 'Tableau blanc'],
  },
  { name: 'Salle Delta', capacity: 6, equipment: ['Écran'] },
];

// Zero-padded so that alphabetical order matches numeric order ("Poste 02" < "Poste 10")
const deskName = (n) => `Poste ${String(n).padStart(2, '0')}`;

async function upsertSpace(tx, { name, spaceType, capacity }) {
  return tx.space.upsert({
    where: { name },
    update: { spaceType, capacity },
    create: { name, spaceType, capacity },
  });
}

async function main() {
  await prisma.$transaction(
    async (tx) => {
      const equipmentIdByLabel = new Map();
      for (const label of EQUIPMENT_LABELS) {
        const equipment = await tx.equipment.upsert({
          where: { label },
          update: {},
          create: { label },
        });
        equipmentIdByLabel.set(label, equipment.id);
      }

      for (let n = 1; n <= DESK_COUNT; n++) {
        await upsertSpace(tx, { name: deskName(n), spaceType: 'DESK', capacity: 1 });
      }

      for (const room of MEETING_ROOMS) {
        const space = await upsertSpace(tx, { ...room, spaceType: 'MEETING_ROOM' });
        await tx.spaceEquipment.createMany({
          data: room.equipment.map((label) => ({
            spaceId: space.id,
            equipmentId: equipmentIdByLabel.get(label),
          })),
          skipDuplicates: true,
        });
      }
    },
    { timeout: 30_000 }, // ~60 sequential queries: the 5s default may be too short
  );

  const [desks, rooms, equipment] = await Promise.all([
    prisma.space.count({ where: { spaceType: 'DESK' } }),
    prisma.space.count({ where: { spaceType: 'MEETING_ROOM' } }),
    prisma.equipment.count(),
  ]);
  console.log(`Seed done: ${desks} desks, ${rooms} meeting rooms, ${equipment} equipment.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
