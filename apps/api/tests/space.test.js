const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');

describe('Space.create', () => {
  it('defaults a desk capacity to 1 (SC-01)', () => {
    const desk = Space.create({ id: '1', name: 'Poste 01', spaceType: 'DESK' });
    expect(desk.capacity.value).toBe(1);
  });

  it('rejects a desk with capacity > 1 (SC-01)', () => {
    expect(() => Space.create({ id: '1', name: 'P', spaceType: 'DESK', capacity: 2 })).toThrow(
      expect.objectContaining({ code: 'INVALID_CAPACITY' }),
    );
  });

  it.each([0, -3, 2.5, undefined])('rejects capacity %p for a room (SC-02)', (capacity) => {
    expect(() =>
      Space.create({ id: '1', name: 'Salle', spaceType: 'MEETING_ROOM', capacity }),
    ).toThrow(expect.objectContaining({ code: 'INVALID_CAPACITY' }));
  });

  it('rejects an unknown space type', () => {
    expect(() => Space.create({ id: '1', name: 'X', spaceType: 'SOFA', capacity: 1 })).toThrow(
      expect.objectContaining({ code: 'INVALID_SPACE_TYPE' }),
    );
  });
});

describe('Space.update / archive / equipment links', () => {
  it('updates name and capacity', () => {
    const room = Space.create({
      id: '1',
      name: 'Salle A',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    room.update({ name: ' Salle B ', capacity: 6 });
    expect(room.name).toBe('Salle B');
    expect(room.capacity.value).toBe(6);
  });

  it('archives a space (SC-03)', () => {
    const room = Space.create({
      id: '1',
      name: 'Salle A',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    room.archive();
    expect(room.isArchived).toBe(true);
  });

  it('attaches and detaches equipment', () => {
    const room = Space.create({
      id: '1',
      name: 'Salle A',
      spaceType: 'MEETING_ROOM',
      capacity: 4,
    });
    const screen = Equipment.create({ id: 'e1', label: 'Écran' });
    room.attachEquipment(screen);
    expect(room.equipment).toHaveLength(1);
    expect(() => room.attachEquipment(screen)).toThrow(
      expect.objectContaining({ code: 'EQUIPMENT_ALREADY_ATTACHED' }),
    );
    room.detachEquipment('e1');
    expect(room.equipment).toHaveLength(0);
    expect(() => room.detachEquipment('e1')).toThrow(
      expect.objectContaining({ code: 'EQUIPMENT_NOT_ATTACHED' }),
    );
  });
});
