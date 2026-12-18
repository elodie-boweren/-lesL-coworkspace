const { EmailAddress } = require('./emailAddress');
const { Role } = require('./role');
const { AccountStatus } = require('./accountStatus');
const {
  AccountNotActiveError,
  EmailAlreadyVerifiedError,
  InvalidAccountStatusError,
} = require('./errors');

class Member {
  constructor({
    id,
    email,
    passwordHash,
    role,
    accountStatus,
    firstName = null,
    lastName = null,
    phone = null,
    photoUrl = null,
  }) {
    this.id = id;
    this.email = email instanceof EmailAddress ? email : EmailAddress.create(email);
    this.passwordHash = passwordHash;
    this.role = role;
    this.accountStatus = accountStatus;
    this.firstName = firstName;
    this.lastName = lastName;
    this.phone = phone;
    this.photoUrl = photoUrl ?? null;
  }

  /** Factory for a brand-new registration: always MEMBER + PENDING_EMAIL_VERIFICATION. */
  static register({ id, email, passwordHash, firstName, lastName, phone = null }) {
    return new Member({
      id,
      email: EmailAddress.create(email),
      passwordHash,
      role: Role.MEMBER,
      accountStatus: AccountStatus.PENDING_EMAIL_VERIFICATION,
      firstName,
      lastName,
      phone,
    });
  }

  /** UpdateProfile — display fields only (email stays the stable identifier). */
  updateProfile({ firstName, lastName, phone }) {
    if (firstName !== undefined) this.firstName = firstName;
    if (lastName !== undefined) this.lastName = lastName;
    if (phone !== undefined) this.phone = phone;
  }

  setPhoto(photoUrl) {
    this.photoUrl = photoUrl || null;
  }

  clearPhoto() {
    this.photoUrl = null;
  }

  verifyEmail() {
    if (this.accountStatus !== AccountStatus.PENDING_EMAIL_VERIFICATION) {
      throw new EmailAlreadyVerifiedError();
    }
    this.accountStatus = AccountStatus.PENDING_APPROVAL;
  }

  /** ID-05: admin approves a registration waiting for validation. */
  approve() {
    if (this.accountStatus !== AccountStatus.PENDING_APPROVAL) {
      throw new InvalidAccountStatusError(
        'Seuls les comptes en attente d’approbation peuvent être validés.',
      );
    }
    this.accountStatus = AccountStatus.ACTIVE;
  }

  /** Admin deactivates an ACTIVE member (no login / booking). */
  deactivate() {
    if (this.accountStatus !== AccountStatus.ACTIVE) {
      throw new InvalidAccountStatusError('Seuls les comptes actifs peuvent être désactivés.');
    }
    this.accountStatus = AccountStatus.INACTIVE;
  }

  /** Admin restores an INACTIVE member to ACTIVE. */
  reactivate() {
    if (this.accountStatus !== AccountStatus.INACTIVE) {
      throw new InvalidAccountStatusError('Seuls les comptes désactivés peuvent être réactivés.');
    }
    this.accountStatus = AccountStatus.ACTIVE;
  }

  /** ID-03: only ACTIVE members can log in. */
  assertCanLogIn() {
    if (this.accountStatus !== AccountStatus.ACTIVE) {
      throw new AccountNotActiveError(this.accountStatus);
    }
  }
}

module.exports = { Member };
