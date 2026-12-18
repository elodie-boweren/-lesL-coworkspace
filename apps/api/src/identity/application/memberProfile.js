function toMemberProfile(member) {
  return {
    memberId: member.id,
    email: member.email.value,
    role: member.role,
    accountStatus: member.accountStatus,
    firstName: member.firstName,
    lastName: member.lastName,
    phone: member.phone,
    photoUrl: member.photoUrl ?? null,
  };
}

module.exports = { toMemberProfile };
