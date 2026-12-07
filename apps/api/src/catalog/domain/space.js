const { SpaceType } = require('./spaceType');
const { Capacity } = require('./capacity');
const { InvalidSpaceTypeError, InvalidSpaceNameError } = require('./errors');

class Space {
  constructor({ id, name, spaceType, capacity, isArchived = false, equipment = [] }) {
    this.id = id;
    this.name = name;
    this.spaceType = spaceType;
    this.capacity = capacity instanceof Capacity ? capacity : new Capacity(capacity);
    this.isArchived = isArchived;
    this.equipment = equipment; // Equipment[]
  }

  /** Factory for a new space: enforces SC-01 / SC-02. */
  static create({ id, name, spaceType, capacity }) {
    if (!Object.values(SpaceType).includes(spaceType)) throw new InvalidSpaceTypeError();
    const trimmedName = typeof name === 'string' ? name.trim() : '';
    if (!trimmedName) throw new InvalidSpaceNameError();
    // A desk defaults to capacity 1 when not provided
    const rawCapacity = spaceType === SpaceType.DESK ? (capacity ?? 1) : capacity;

    return new Space({
      id,
      name: trimmedName,
      spaceType,
      capacity: Capacity.forSpaceType(spaceType, rawCapacity),
    });
  }

  archive() {
    this.isArchived = true;
  }
}

module.exports = { Space };
