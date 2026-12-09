const { createCreateEquipment } = require('../src/catalog/application/createEquipment');
const { createUpdateEquipment } = require('../src/catalog/application/updateEquipment');
const { createDeleteEquipment } = require('../src/catalog/application/deleteEquipment');
const { Equipment } = require('../src/catalog/domain/equipment');

const withCode = (code) => expect.objectContaining({ code });
const EQUIPMENT_ID = '11111111-1111-4111-8111-111111111111';

function createMemoryEquipmentRepo(initial = []) {
  const items = new Map(initial.map((e) => [e.id, e]));
  const attached = new Set();

  return {
    async findById(id) {
      return items.get(id) ?? null;
    },
    async findByLabel(label) {
      return [...items.values()].find((e) => e.label === label) ?? null;
    },
    async create(equipment) {
      items.set(equipment.id, equipment);
    },
    async update(equipment) {
      items.set(equipment.id, equipment);
    },
    async delete(id) {
      items.delete(id);
    },
    async isAttachedToAnySpace(id) {
      return attached.has(id);
    },
    markAttached(id) {
      attached.add(id);
    },
  };
}

describe('Equipment catalog use cases (acceptance SC-A13)', () => {
  it('creates equipment with a trimmed label', async () => {
    const equipmentRepository = createMemoryEquipmentRepo();
    const createEquipment = createCreateEquipment({ equipmentRepository });

    const equipment = await createEquipment({ label: '  Tableau blanc  ' });
    expect(equipment.label).toBe('Tableau blanc');
    expect(await equipmentRepository.findById(equipment.id)).toEqual(equipment);
  });

  it('rejects a duplicate label', async () => {
    const equipmentRepository = createMemoryEquipmentRepo([
      new Equipment({ id: EQUIPMENT_ID, label: 'Écran' }),
    ]);
    const createEquipment = createCreateEquipment({ equipmentRepository });

    await expect(createEquipment({ label: 'Écran' })).rejects.toThrow(
      withCode('EQUIPMENT_LABEL_TAKEN'),
    );
  });

  it('renames equipment', async () => {
    const equipmentRepository = createMemoryEquipmentRepo([
      new Equipment({ id: EQUIPMENT_ID, label: 'Écran' }),
    ]);
    const updateEquipment = createUpdateEquipment({ equipmentRepository });

    const updated = await updateEquipment({ equipmentId: EQUIPMENT_ID, label: 'Grand écran' });
    expect(updated.label).toBe('Grand écran');
  });

  it('deletes unused equipment and blocks delete when still attached', async () => {
    const equipmentRepository = createMemoryEquipmentRepo([
      new Equipment({ id: EQUIPMENT_ID, label: 'Écran' }),
    ]);
    const deleteEquipment = createDeleteEquipment({ equipmentRepository });

    await deleteEquipment({ equipmentId: EQUIPMENT_ID });
    expect(await equipmentRepository.findById(EQUIPMENT_ID)).toBeNull();

    const again = createMemoryEquipmentRepo([new Equipment({ id: EQUIPMENT_ID, label: 'Écran' })]);
    again.markAttached(EQUIPMENT_ID);
    const deleteAttached = createDeleteEquipment({ equipmentRepository: again });

    await expect(deleteAttached({ equipmentId: EQUIPMENT_ID })).rejects.toThrow(
      withCode('EQUIPMENT_IN_USE'),
    );
  });
});
