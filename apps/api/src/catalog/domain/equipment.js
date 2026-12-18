const { InvalidEquipmentLabelError } = require('./errors');

class Equipment {
  constructor({ id, label }) {
    this.id = id;
    this.label = label;
  }

  static create({ id, label }) {
    const trimmed = typeof label === 'string' ? label.trim() : '';
    if (!trimmed) throw new InvalidEquipmentLabelError();
    return new Equipment({ id, label: trimmed });
  }

  rename(label) {
    const trimmed = typeof label === 'string' ? label.trim() : '';
    if (!trimmed) throw new InvalidEquipmentLabelError();
    this.label = trimmed;
  }
}

module.exports = { Equipment };
