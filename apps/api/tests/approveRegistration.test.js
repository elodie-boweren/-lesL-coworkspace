const { createApproveRegistration } = require('../src/identity/application/approveRegistration');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const { REGISTRATION_APPROVED } = require('../src/identity/domain/events');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const withCode = (code) => expect.objectContaining({ code });

function pendingMember() {
  return new Member({
    id: MEMBER_ID,
    email: 'pending@cowork.local',
    passwordHash: 'hash',
    role: Role.MEMBER,
    accountStatus: AccountStatus.PENDING_APPROVAL,
    firstName: 'Camille',
    lastName: 'Durand',
  });
}

describe('ApproveRegistration (acceptance ID-A05)', () => {
  it('approves a pending member and publishes RegistrationApproved', async () => {
    const memberRepository = createInMemoryMemberRepository([pendingMember()]);
    const published = [];
    const approveRegistration = createApproveRegistration({
      memberRepository,
      eventBus: {
        async publish(eventName, event) {
          published.push({ eventName, event });
        },
      },
    });

    const member = await approveRegistration({ memberId: MEMBER_ID });

    expect(member.accountStatus).toBe(AccountStatus.ACTIVE);
    expect((await memberRepository.findById(MEMBER_ID)).accountStatus).toBe(AccountStatus.ACTIVE);
    expect(published).toEqual([
      expect.objectContaining({
        eventName: REGISTRATION_APPROVED,
        event: expect.objectContaining({
          memberId: MEMBER_ID,
          email: 'pending@cowork.local',
        }),
      }),
    ]);
  });

  it('rejects approving a member who is not pending approval', async () => {
    const active = pendingMember();
    active.accountStatus = AccountStatus.ACTIVE;
    const memberRepository = createInMemoryMemberRepository([active]);
    const approveRegistration = createApproveRegistration({
      memberRepository,
      eventBus: { async publish() {} },
    });

    await expect(approveRegistration({ memberId: MEMBER_ID })).rejects.toThrow(
      withCode('INVALID_ACCOUNT_STATUS'),
    );
  });
});
