const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('member status routes (acceptance ID-A06)', () => {
  let app;
  let adminToken;
  let memberToken;
  let memberRepository;

  beforeAll(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: MEMBER_ID,
        email: 'member@cowork.local',
        passwordHash: 'member-hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.ACTIVE,
        firstName: 'Camille',
      }),
      new Member({
        id: ADMIN_ID,
        email: 'admin@cowork.local',
        passwordHash: 'admin-hash',
        role: Role.ADMIN,
        accountStatus: AccountStatus.ACTIVE,
      }),
    ]);

    app = buildApp({
      identity: {
        memberRepository,
        passwordHasher: {
          async hash(plain) {
            return `hash:${plain}`;
          },
          async verify(hash, plain) {
            return hash === `hash:${plain}` || hash === 'member-hash' || hash === 'admin-hash';
          },
        },
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: ADMIN_ID, role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: MEMBER_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('lets an admin deactivate a member then blocks login', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/deactivate`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({ id: MEMBER_ID, accountStatus: 'INACTIVE' }),
    );

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'member@cowork.local', password: 'any' },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json().code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('lets an admin reactivate a member then allows login', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/reactivate`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(expect.objectContaining({ id: MEMBER_ID, accountStatus: 'ACTIVE' }));

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'member@cowork.local', password: 'any' },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().accessToken).toBeTruthy();
  });

  it('forbids a non-admin from deactivating', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${MEMBER_ID}/deactivate`,
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });
});
