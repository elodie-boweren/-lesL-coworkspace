const { InvalidCredentialsError } = require('../domain/errors');

/**
 * GetCurrentMember — profile for the authenticated JWT subject.
 */
function createGetCurrentMember({ memberRepository }) {
  return async function getCurrentMember({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new InvalidCredentialsError();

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

module.exports = { createGetCurrentMember };
