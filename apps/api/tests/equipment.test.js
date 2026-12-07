const { Equipment } = require('../src/catalog/domain/equipment');

describe('Equipment', () => {
  it('creates with a trimmed label', () => {
    const equipment = Equipment.create({ id: '1', label: '  Écran  ' });
    expect(equipment.label).toBe('Écran');
  });

  it('rejects an empty label', () => {
    expect(() => Equipment.create({ id: '1', label: '   ' })).toThrow(
      expect.objectContaining({ code: 'INVALID_EQUIPMENT_LABEL' }),
    );
  });

  it('renames', () => {
    const equipment = Equipment.create({ id: '1', label: 'Écran' });
    equipment.rename(' Grand écran ');
    expect(equipment.label).toBe('Grand écran');
  });
});
