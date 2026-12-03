const { EmailAddress } = require('../domain/emailAddress');
const { InvalidCredentialsError } = require('../domain/errors');

function createLogIn({ memberRepository, passwordHasher }) {
  return async function logIn({ email, password }) {
    let emailAddress;
    try {
      emailAddress = EmailAddress.create(email);
    } catch {
      throw new InvalidCredentialsError();
    }

    const member = await memberRepository.findByEmail(emailAddress);
    if (!member || !(await passwordHasher.verify(member.passwordHash, password))) {
      throw new InvalidCredentialsError();
    }

    member.assertCanLogIn(); // ID-03
    return { memberId: member.id, role: member.role };
  };
}

module.exports = { createLogIn };
