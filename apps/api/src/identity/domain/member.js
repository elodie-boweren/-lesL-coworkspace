const { EmailAddress } = require('./emailAddress');
const { Role } = require('./role');
const { AccountStatus } = require('./accountStatus');
const { AccountNotActiveError, EmailAlreadyVerifiedError } = require('./errors');

class Member {
  constructor({ id, email, passwordHash, role, accountStatus, firstName = null, lastName = null }) {
    this.id = id;
    this.email = email instanceof EmailAddress ? email : EmailAddress.create(email);
    this.passwordHash = passwordHash;
    this.role = role;
    this.accountStatus = accountStatus;
    this.firstName = firstName;
    this.lastName = lastName;
  }

  /** Factory for a brand-new registration: always MEMBER + PENDING_EMAIL_VERIFICATION. */
  static register({ id, email, passwordHash, firstName, lastName }) {
    return new Member({
      id,
      email: EmailAddress.create(email),
      passwordHash,
      role: Role.MEMBER,
      accountStatus: AccountStatus.PENDING_EMAIL_VERIFICATION,
      firstName,
      lastName,
    });
  }

  verifyEmail() {
    if (this.accountStatus !== AccountStatus.PENDING_EMAIL_VERIFICATION) {
      throw new EmailAlreadyVerifiedError();
    }
    this.accountStatus = AccountStatus.PENDING_APPROVAL;
  }

  /** ID-03: only ACTIVE members can log in. */
  assertCanLogIn() {
    if (this.accountStatus !== AccountStatus.ACTIVE) {
      throw new AccountNotActiveError(this.accountStatus);
    }
  }
}

module.exports = { Member };
