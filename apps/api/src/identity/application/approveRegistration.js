const { MemberNotFoundError } = require('../domain/errors');
const { REGISTRATION_APPROVED, registrationApproved } = require('../domain/events');

/**
 * ApproveRegistration — admin turns PENDING_APPROVAL into ACTIVE.
 */
function createApproveRegistration({ memberRepository, eventBus }) {
  return async function approveRegistration({ memberId } = {}) {
    const member = await memberRepository.findById(memberId);
    if (!member) throw new MemberNotFoundError();

    member.approve();
    await memberRepository.update(member);

    await eventBus.publish(
      REGISTRATION_APPROVED,
      registrationApproved({
        memberId: member.id,
        email: member.email.value,
        firstName: member.firstName,
        lastName: member.lastName,
      }),
    );

    return member;
  };
}

module.exports = { createApproveRegistration };
