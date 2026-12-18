const { InvalidCredentialsError } = require('../domain/errors');

/**
 * UpdateProfile — first name, last name, phone for the authenticated member.
 */
function createUpdateProfile({ memberRepository }) {
  return async function updateProfile({ memberId, firstName, lastName, phone } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new InvalidCredentialsError();

    member.updateProfile({ firstName, lastName, phone });
    await memberRepository.update(member);

    return {
      memberId: member.id,
      email: member.email.value,
      role: member.role,
      accountStatus: member.accountStatus,
      firstName: member.firstName,
      lastName: member.lastName,
      phone: member.phone,
    };
  };
}

module.exports = { createUpdateProfile };
