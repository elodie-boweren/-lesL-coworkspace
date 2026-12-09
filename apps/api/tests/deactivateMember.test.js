const { createDeactivateMember } = require('../src/identity/application/deactivateMember');
const { createReactivateMember } = require('../src/identity/application/reactivateMember');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const withCode = (code) => expect.objectContaining({ code });

function activeMember() {
  return new Member({
    id: MEMBER_ID,
    email: 'member@cowork.local',
    passwordHash: 'hash',
    role: Role.MEMBER,
    accountStatus: AccountStatus.ACTIVE,
    firstName: 'Camille',
    lastName: 'Durand',
  });
}

describe('DeactivateMember / ReactivateMember (acceptance ID-A06)', () => {
  it('deactivates an ACTIVE member', async () => {
    const memberRepository = createInMemoryMemberRepository([activeMember()]);
    const deactivateMember = createDeactivateMember({ memberRepository });

    const member = await deactivateMember({ memberId: MEMBER_ID });

    expect(member.accountStatus).toBe(AccountStatus.INACTIVE);
    expect((await memberRepository.findById(MEMBER_ID)).accountStatus).toBe(AccountStatus.INACTIVE);
  });

  it('rejects deactivating a member who is not ACTIVE', async () => {
    const pending = activeMember();
    pending.accountStatus = AccountStatus.PENDING_APPROVAL;
    const memberRepository = createInMemoryMemberRepository([pending]);
    const deactivateMember = createDeactivateMember({ memberRepository });

    await expect(deactivateMember({ memberId: MEMBER_ID })).rejects.toThrow(
      withCode('INVALID_ACCOUNT_STATUS'),
    );
  });

  it('reactivates an INACTIVE member', async () => {
    const inactive = activeMember();
    inactive.accountStatus = AccountStatus.INACTIVE;
    const memberRepository = createInMemoryMemberRepository([inactive]);
    const reactivateMember = createReactivateMember({ memberRepository });

    const member = await reactivateMember({ memberId: MEMBER_ID });

    expect(member.accountStatus).toBe(AccountStatus.ACTIVE);
    expect((await memberRepository.findById(MEMBER_ID)).accountStatus).toBe(AccountStatus.ACTIVE);
  });

  it('rejects reactivating a member who is not INACTIVE', async () => {
    const memberRepository = createInMemoryMemberRepository([activeMember()]);
    const reactivateMember = createReactivateMember({ memberRepository });

    await expect(reactivateMember({ memberId: MEMBER_ID })).rejects.toThrow(
      withCode('INVALID_ACCOUNT_STATUS'),
    );
  });
});
