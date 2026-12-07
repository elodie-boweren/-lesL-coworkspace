const { Space } = require('../src/catalog/domain/space');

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
