const { SpaceType } = require('./spaceType');
const { InvalidCapacityError } = require('./errors');

class Capacity {
  constructor(value) {
    this.value = value;
    Object.freeze(this);
  }

  static forSpaceType(spaceType, value) {
    // SC-02: capacity is a positive integer
    if (!Number.isInteger(value) || value <= 0) throw new InvalidCapacityError();
    // SC-01: a desk has a capacity of 1
    if (spaceType === SpaceType.DESK && value !== 1) {
      throw new InvalidCapacityError('Un poste de travail a une capacité de 1.');
    }
    return new Capacity(value);
  }
}

module.exports = { Capacity };
