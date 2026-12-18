const { DomainError } = require('../../shared/domainError');

class InvalidEmailError extends DomainError {
  constructor() {
    super('INVALID_EMAIL', 'Adresse e-mail invalide.');
  }
}
class EmailAlreadyUsedError extends DomainError {
  constructor() {
    super('EMAIL_ALREADY_USED', 'Cette adresse e-mail est déjà utilisée.');
  }
}
class InvalidCredentialsError extends DomainError {
  constructor() {
    super('INVALID_CREDENTIALS', 'E-mail ou mot de passe incorrect.');
  }
}
class AccountNotActiveError extends DomainError {
  constructor(status) {
    const messages = {
      PENDING_EMAIL_VERIFICATION: 'Veuillez d’abord confirmer votre adresse e-mail.',
      PENDING_APPROVAL: 'Votre compte est en attente de validation par un administrateur.',
      INACTIVE: 'Votre compte est désactivé.',
    };
    super('ACCOUNT_NOT_ACTIVE', messages[status] ?? 'Compte inactif.', { status });
  }
}
class InvalidTokenError extends DomainError {
  constructor() {
    super('INVALID_TOKEN', 'Ce lien est invalide ou a expiré.');
  }
}
class EmailAlreadyVerifiedError extends DomainError {
  constructor() {
    super('EMAIL_ALREADY_VERIFIED', 'Cette adresse e-mail est déjà confirmée.');
  }
}
class InvalidAccountStatusError extends DomainError {
  constructor(message = 'Le statut du compte ne permet pas cette action.') {
    super('INVALID_ACCOUNT_STATUS', message);
  }
}
class MemberNotFoundError extends DomainError {
  constructor() {
    super('MEMBER_NOT_FOUND', 'Membre introuvable.');
  }
}
class InvalidProfilePhotoError extends DomainError {
  constructor() {
    super('INVALID_PROFILE_PHOTO', 'La photo doit être un JPEG, PNG ou WebP de 5 Mo maximum.');
  }
}

module.exports = {
  InvalidEmailError,
  EmailAlreadyUsedError,
  InvalidCredentialsError,
  AccountNotActiveError,
  InvalidTokenError,
  EmailAlreadyVerifiedError,
  InvalidAccountStatusError,
  MemberNotFoundError,
  InvalidProfilePhotoError,
};
