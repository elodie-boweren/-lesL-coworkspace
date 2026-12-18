const { DomainError } = require('../../shared/domainError');

class InvalidSpaceTypeError extends DomainError {
  constructor() {
    super('INVALID_SPACE_TYPE', 'Type d’espace invalide.');
  }
}
class InvalidSpaceNameError extends DomainError {
  constructor() {
    super('INVALID_SPACE_NAME', 'Le nom de l’espace est obligatoire.');
  }
}
class InvalidCapacityError extends DomainError {
  constructor(message = 'La capacité doit être un entier positif.') {
    super('INVALID_CAPACITY', message);
  }
}
class SpaceNotFoundError extends DomainError {
  constructor() {
    super('SPACE_NOT_FOUND', 'Espace introuvable.');
  }
}
class SpaceNameTakenError extends DomainError {
  constructor() {
    super('SPACE_NAME_TAKEN', 'Un espace avec ce nom existe déjà.');
  }
}
class InvalidEquipmentLabelError extends DomainError {
  constructor() {
    super('INVALID_EQUIPMENT_LABEL', 'Le libellé de l’équipement est obligatoire.');
  }
}
class EquipmentNotFoundError extends DomainError {
  constructor() {
    super('EQUIPMENT_NOT_FOUND', 'Équipement introuvable.');
  }
}
class EquipmentLabelTakenError extends DomainError {
  constructor() {
    super('EQUIPMENT_LABEL_TAKEN', 'Un équipement avec ce libellé existe déjà.');
  }
}
class EquipmentInUseError extends DomainError {
  constructor() {
    super(
      'EQUIPMENT_IN_USE',
      'Cet équipement est encore lié à un ou plusieurs espaces. Détachez-le avant de le supprimer.',
    );
  }
}
class EquipmentAlreadyAttachedError extends DomainError {
  constructor() {
    super('EQUIPMENT_ALREADY_ATTACHED', 'Cet équipement est déjà lié à cet espace.');
  }
}
class EquipmentNotAttachedError extends DomainError {
  constructor() {
    super('EQUIPMENT_NOT_ATTACHED', 'Cet équipement n’est pas lié à cet espace.');
  }
}
class EquipmentNotAllowedOnDeskError extends DomainError {
  constructor() {
    super(
      'EQUIPMENT_NOT_ALLOWED_ON_DESK',
      'Les équipements ne peuvent être attachés qu’aux salles de réunion.',
    );
  }
}
class InvalidSpacePhotoError extends DomainError {
  constructor() {
    super(
      'INVALID_SPACE_PHOTO',
      'Photo invalide. Formats acceptés : JPEG, PNG ou WebP (max. 5 Mo).',
    );
  }
}

module.exports = {
  InvalidSpaceTypeError,
  InvalidSpaceNameError,
  InvalidCapacityError,
  SpaceNotFoundError,
  SpaceNameTakenError,
  InvalidEquipmentLabelError,
  EquipmentNotFoundError,
  EquipmentLabelTakenError,
  EquipmentInUseError,
  EquipmentAlreadyAttachedError,
  EquipmentNotAttachedError,
  EquipmentNotAllowedOnDeskError,
  InvalidSpacePhotoError,
};
