const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

describe('PATCH /auth/me', () => {
  let app;
  let memberRepository;
  let token;

  beforeEach(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'camille@example.com',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
        lastName: 'Durand',
        phone: null,
      }),
    ]);

    app = buildApp({
      identity: {
        memberRepository,
        passwordHasher: {
          async hash(plain) {
            return `hash:${plain}`;
          },
          async verify() {
            return true;
          },
        },
      },
    });
    await app.ready();
    token = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterEach(() => app.close());

  it('updates name and phone for the authenticated member', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
      payload: {
        firstName: 'Camille',
        lastName: 'Martin',
        phone: '06 12 34 56 78',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      memberId: MEMBER_ID,
      email: 'camille@example.com',
      role: 'MEMBER',
      accountStatus: 'ACTIVE',
      firstName: 'Camille',
      lastName: 'Martin',
      phone: '06 12 34 56 78',
      photoUrl: null,
    });

    const stored = await memberRepository.findById(MEMBER_ID);
    expect(stored.lastName).toBe('Martin');
    expect(stored.phone).toBe('06 12 34 56 78');
  });

  it('clears phone when sent empty and leaves omitted fields unchanged', async () => {
    await memberRepository.update(
      new Member({
        id: MEMBER_ID,
        email: 'camille@example.com',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
        lastName: 'Durand',
        phone: '0102030405',
      }),
    );

    const res = await app.inject({
      method: 'PATCH',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
      payload: { phone: '' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      firstName: 'Camille',
      lastName: 'Durand',
      phone: null,
    });
  });

  it('requires authentication', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/auth/me',
      payload: { firstName: 'Ada' },
    });
    expect(res.statusCode).toBe(401);
  });
});
