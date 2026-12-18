const { SpaceType } = require('./spaceType');
const { Capacity } = require('./capacity');
const {
  InvalidSpaceTypeError,
  InvalidSpaceNameError,
  EquipmentAlreadyAttachedError,
  EquipmentNotAttachedError,
  EquipmentNotAllowedOnDeskError,
} = require('./errors');

class Space {
  constructor({
    id,
    name,
    spaceType,
    capacity,
    isArchived = false,
    photoUrl = null,
    equipment = [],
  }) {
    this.id = id;
    this.name = name;
    this.spaceType = spaceType;
    this.capacity = capacity instanceof Capacity ? capacity : new Capacity(capacity);
    this.isArchived = isArchived;
    this.photoUrl = photoUrl ?? null;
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

  update({ name, capacity } = {}) {
    if (name !== undefined) {
      const trimmedName = typeof name === 'string' ? name.trim() : '';
      if (!trimmedName) throw new InvalidSpaceNameError();
      this.name = trimmedName;
    }
    if (capacity !== undefined) {
      this.capacity = Capacity.forSpaceType(this.spaceType, capacity);
    }
  }

  attachEquipment(equipment) {
    if (this.spaceType === SpaceType.DESK) {
      throw new EquipmentNotAllowedOnDeskError();
    }
    if (this.equipment.some((e) => e.id === equipment.id)) {
      throw new EquipmentAlreadyAttachedError();
    }
    this.equipment = [...this.equipment, equipment];
  }

  detachEquipment(equipmentId) {
    if (!this.equipment.some((e) => e.id === equipmentId)) {
      throw new EquipmentNotAttachedError();
    }
    this.equipment = this.equipment.filter((e) => e.id !== equipmentId);
  }

  /** SC-03: spaces are archived, not hard-deleted. */
  archive() {
    this.isArchived = true;
  }

  /** Restore an archived space so it appears again in the member catalog. */
  unarchive() {
    this.isArchived = false;
  }

  setPhoto(photoUrl) {
    this.photoUrl = photoUrl || null;
  }

  clearPhoto() {
    this.photoUrl = null;
  }
}

module.exports = { Space };
