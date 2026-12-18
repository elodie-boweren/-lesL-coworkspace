const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('GET /auth/me', () => {
  let app;
  let token;

  beforeAll(async () => {
    const memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'camille@example.com',
        passwordHash: 'hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
        lastName: 'Durand',
        phone: '06 00 00 00 00',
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

  afterAll(() => app.close());

  it('returns the authenticated member profile including names', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/auth/me',
      headers: { authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      memberId: MEMBER_ID,
      email: 'camille@example.com',
      role: 'MEMBER',
      accountStatus: 'ACTIVE',
      firstName: 'Camille',
      lastName: 'Durand',
      phone: '06 00 00 00 00',
      photoUrl: null,
    });
  });

  it('requires authentication', async () => {
    const res = await app.inject({ method: 'GET', url: '/auth/me' });
    expect(res.statusCode).toBe(401);
  });
});
