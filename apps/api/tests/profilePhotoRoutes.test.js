const { buildApp } = require('../src/app');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const { InvalidProfilePhotoError } = require('../src/identity/domain/errors');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');

const MEMBER_ID = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

function multipartPhoto({ mimeType = 'image/jpeg', filename = 'avatar.jpg' } = {}) {
  const boundary = '----coworkphoto';
  const payload = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="photo"; filename="${filename}"`,
    `Content-Type: ${mimeType}`,
    '',
    'fake-image-bytes',
    `--${boundary}--`,
    '',
  ].join('\r\n');

  return {
    payload,
    headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
  };
}

describe('POST /auth/me/photo', () => {
  let app;
  let memberRepository;
  let token;
  let savedUrls;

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
      }),
    ]);
    savedUrls = [];

    app = buildApp({
      identity: {
        memberRepository,
        memberPhotoStorage: {
          async save({ memberId, mimeType }) {
            if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
              throw new InvalidProfilePhotoError();
            }
            const url = `/uploads/members/${memberId}-${savedUrls.length + 1}.jpg`;
            savedUrls.push(url);
            return url;
          },
          async remove(url) {
            const index = savedUrls.indexOf(url);
            if (index >= 0) savedUrls.splice(index, 1);
          },
        },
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

  it('uploads a profile photo for the authenticated member', async () => {
    const file = multipartPhoto();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/me/photo',
      headers: { authorization: `Bearer ${token}`, ...file.headers },
      payload: file.payload,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().photoUrl).toMatch(/^\/uploads\/members\//);
    expect((await memberRepository.findById(MEMBER_ID)).photoUrl).toBe(res.json().photoUrl);
  });

  it('replaces an existing profile photo', async () => {
    const first = multipartPhoto();
    await app.inject({
      method: 'POST',
      url: '/auth/me/photo',
      headers: { authorization: `Bearer ${token}`, ...first.headers },
      payload: first.payload,
    });

    const second = multipartPhoto({ mimeType: 'image/png', filename: 'avatar.png' });
    const res = await app.inject({
      method: 'POST',
      url: '/auth/me/photo',
      headers: { authorization: `Bearer ${token}`, ...second.headers },
      payload: second.payload,
    });

    expect(res.statusCode).toBe(200);
    expect(savedUrls).toEqual([res.json().photoUrl]);
  });

  it('rejects an unsupported file type', async () => {
    const file = multipartPhoto({ mimeType: 'application/pdf', filename: 'cv.pdf' });
    const res = await app.inject({
      method: 'POST',
      url: '/auth/me/photo',
      headers: { authorization: `Bearer ${token}`, ...file.headers },
      payload: file.payload,
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().code).toBe('INVALID_PROFILE_PHOTO');
  });

  it('returns 401 without a token', async () => {
    const file = multipartPhoto();
    const res = await app.inject({
      method: 'POST',
      url: '/auth/me/photo',
      headers: file.headers,
      payload: file.payload,
    });
    expect(res.statusCode).toBe(401);
  });
});
