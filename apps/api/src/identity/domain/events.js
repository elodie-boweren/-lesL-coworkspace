/** @typedef {'MemberRegistered'} IdentityEventName */

const MEMBER_REGISTERED = 'MemberRegistered';

/**
 * @param {{ memberId: string, email: string, firstName?: string, lastName?: string }} props
 */
function memberRegistered(props) {
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return {
    type: MEMBER_REGISTERED,
    occurredAt: new Date().toISOString(),
    memberId: props.memberId,
    email: props.email,
    memberName: name || undefined,
  };
}

module.exports = {
  MEMBER_REGISTERED,
  memberRegistered,
};
