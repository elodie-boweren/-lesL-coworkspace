/** @typedef {'MemberRegistered' | 'MemberEmailVerified' | 'RegistrationApproved' | 'PasswordResetRequested'} IdentityEventName */

const MEMBER_REGISTERED = 'MemberRegistered';
const MEMBER_EMAIL_VERIFIED = 'MemberEmailVerified';
const REGISTRATION_APPROVED = 'RegistrationApproved';
const PASSWORD_RESET_REQUESTED = 'PasswordResetRequested';

/**
 * Emitted after RegisterMember. Member is PENDING_EMAIL_VERIFICATION.
 * Notifications: send verification link to the member.
 *
 * @param {{ memberId: string, email: string, firstName?: string, lastName?: string, verificationUrl: string }} props
 */
function memberRegistered(props) {
  if (!props.verificationUrl) {
    throw new Error('memberRegistered requires verificationUrl');
  }
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return {
    type: MEMBER_REGISTERED,
    occurredAt: new Date().toISOString(),
    memberId: props.memberId,
    email: props.email,
    memberName: name || undefined,
    verificationUrl: props.verificationUrl,
  };
}

/**
 * Emitted after VerifyEmail. Member is now PENDING_APPROVAL.
 * Notifications: notify admins (NEW_MEMBER_PENDING).
 *
 * @param {{ memberId: string, email: string, firstName?: string, lastName?: string }} props
 */
function memberEmailVerified(props) {
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return {
    type: MEMBER_EMAIL_VERIFIED,
    occurredAt: new Date().toISOString(),
    memberId: props.memberId,
    email: props.email,
    memberName: name || undefined,
  };
}

/**
 * @param {{ memberId: string, email: string, firstName?: string, lastName?: string }} props
 */
function registrationApproved(props) {
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return {
    type: REGISTRATION_APPROVED,
    occurredAt: new Date().toISOString(),
    memberId: props.memberId,
    email: props.email,
    memberName: name || undefined,
  };
}

/**
 * @param {{ memberId: string, email: string, firstName?: string, lastName?: string, resetUrl: string }} props
 */
function passwordResetRequested(props) {
  if (!props.resetUrl) {
    throw new Error('passwordResetRequested requires resetUrl');
  }
  const name = [props.firstName, props.lastName].filter(Boolean).join(' ').trim();
  return {
    type: PASSWORD_RESET_REQUESTED,
    occurredAt: new Date().toISOString(),
    memberId: props.memberId,
    email: props.email,
    memberName: name || undefined,
    resetUrl: props.resetUrl,
  };
}

module.exports = {
  MEMBER_REGISTERED,
  MEMBER_EMAIL_VERIFIED,
  REGISTRATION_APPROVED,
  PASSWORD_RESET_REQUESTED,
  memberRegistered,
  memberEmailVerified,
  registrationApproved,
  passwordResetRequested,
};
