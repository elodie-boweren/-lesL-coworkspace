const { createCreateSpace } = require('../src/catalog/application/createSpace');
const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');

const withCode = (code) => expect.objectContaining({ code });
const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';

function createMemoryRepos({ spaces = [], equipment = [] } = {}) {
  const spaceById = new Map(spaces.map((s) => [s.id, s]));
  const equipmentById = new Map(equipment.map((e) => [e.id, e]));

  return {
    spaceRepository: {
      async findById(id) {
        return spaceById.get(id) ?? null;
      },
      async findByName(name) {
        return [...spaceById.values()].find((s) => s.name === name) ?? null;
      },
      async create(space) {
        spaceById.set(space.id, space);
      },
      async attachEquipment() {},
    },
    equipmentRepository: {
      async findById(id) {
        return equipmentById.get(id) ?? null;
      },
    },
  };
}

describe('CreateSpace (acceptance SC-A06 / SC-A09)', () => {
  it('SC-A06: creates a desk with capacity forced to 1', async () => {
    const { spaceRepository, equipmentRepository } = createMemoryRepos();
    const createSpace = createCreateSpace({ spaceRepository, equipmentRepository });

    const space = await createSpace({ name: 'Poste 99', spaceType: 'DESK' });

    expect(space.spaceType).toBe('DESK');
    expect(space.capacity.value).toBe(1);
    expect(await spaceRepository.findById(space.id)).toEqual(space);
  });

  it('SC-A09: rejects a duplicate space name', async () => {
    const existing = Space.create({
      id: 'existing',
      name: 'Salle Ada',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    const { spaceRepository, equipmentRepository } = createMemoryRepos({ spaces: [existing] });
    const createSpace = createCreateSpace({ spaceRepository, equipmentRepository });

    await expect(
      createSpace({ name: 'Salle Ada', spaceType: 'MEETING_ROOM', capacity: 6 }),
    ).rejects.toThrow(withCode('SPACE_NAME_TAKEN'));
  });

  it('can create a room with equipment ids attached', async () => {
    const screen = new Equipment({ id: EQUIPMENT_ID, label: 'Écran' });
    const { spaceRepository, equipmentRepository } = createMemoryRepos({
      equipment: [screen],
    });
    const createSpace = createCreateSpace({ spaceRepository, equipmentRepository });

    const space = await createSpace({
      name: 'Salle Turing',
      spaceType: 'MEETING_ROOM',
      capacity: 8,
      equipmentIds: [EQUIPMENT_ID],
    });

    expect(space.equipment).toEqual([
      expect.objectContaining({ id: EQUIPMENT_ID, label: 'Écran' }),
    ]);
  });
});
