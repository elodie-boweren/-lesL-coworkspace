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

module.exports = {
  InvalidSpaceTypeError,
  InvalidSpaceNameError,
  InvalidCapacityError,
  SpaceNotFoundError,
};
