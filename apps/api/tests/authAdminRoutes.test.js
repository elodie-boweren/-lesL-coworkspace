const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const PENDING_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ADMIN_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

describe('auth admin routes (acceptance ID-A05 / ID-A08 / AD-A01)', () => {
  let app;
  let adminToken;
  let memberToken;
  let memberRepository;

  beforeAll(async () => {
    memberRepository = createInMemoryMemberRepository([
      new Member({
        id: PENDING_ID,
        email: 'pending@cowork.local',
        passwordHash: 'pending-hash',
        role: Role.MEMBER,
        accountStatus: AccountStatus.PENDING_APPROVAL,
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
            return hash === `hash:${plain}` || hash === 'pending-hash' || hash === 'admin-hash';
          },
        },
      },
    });
    await app.ready();
    adminToken = app.jwt.sign({ sub: ADMIN_ID, role: 'ADMIN' });
    memberToken = app.jwt.sign({ sub: PENDING_ID, role: 'MEMBER' });
  });

  afterAll(() => app.close());

  it('ID-A08: login is refused while PENDING_APPROVAL', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'pending@cowork.local', password: 'any' },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('AD-A01: admin can list pending members', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/admin/members?status=PENDING_APPROVAL',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual([
      expect.objectContaining({
        id: PENDING_ID,
        email: 'pending@cowork.local',
        accountStatus: 'PENDING_APPROVAL',
      }),
    ]);
  });

  it('ID-A05: admin approves a pending registration', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${PENDING_ID}/approve`,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(
      expect.objectContaining({ id: PENDING_ID, accountStatus: 'ACTIVE' }),
    );

    const login = await app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'pending@cowork.local', password: 'any' },
    });
    expect(login.statusCode).toBe(200);
    expect(login.json().accessToken).toBeTruthy();
  });

  it('forbids a non-admin from approving', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/admin/members/${PENDING_ID}/approve`,
      headers: { authorization: `Bearer ${memberToken}` },
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().code).toBe('FORBIDDEN');
  });
});
