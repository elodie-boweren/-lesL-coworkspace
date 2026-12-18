const { Readable } = require('node:stream');
const { Member } = require('../src/identity/domain/member');
const { AccountStatus } = require('../src/identity/domain/accountStatus');
const { Role } = require('../src/identity/domain/role');
const { InvalidProfilePhotoError } = require('../src/identity/domain/errors');
const {
  createInMemoryMemberRepository,
} = require('../src/identity/infrastructure/inMemoryMemberRepository');
const { createSetMemberPhoto } = require('../src/identity/application/setMemberPhoto');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('setMemberPhoto', () => {
  function build() {
    const memberRepository = createInMemoryMemberRepository([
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
    const savedUrls = [];
    const memberPhotoStorage = {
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
    };

    return {
      savedUrls,
      memberRepository,
      setMemberPhoto: createSetMemberPhoto({ memberRepository, memberPhotoStorage }),
    };
  }

  it('stores a photo URL on the member', async () => {
    const { setMemberPhoto, memberRepository } = build();

    const profile = await setMemberPhoto({
      memberId: MEMBER_ID,
      mimeType: 'image/jpeg',
      stream: Readable.from(['fake']),
    });

    expect(profile.photoUrl).toMatch(/^\/uploads\/members\//);
    expect((await memberRepository.findById(MEMBER_ID)).photoUrl).toBe(profile.photoUrl);
  });

  it('replaces the previous photo and removes the old file', async () => {
    const { setMemberPhoto, savedUrls } = build();

    const first = await setMemberPhoto({
      memberId: MEMBER_ID,
      mimeType: 'image/png',
      stream: Readable.from(['one']),
    });
    const second = await setMemberPhoto({
      memberId: MEMBER_ID,
      mimeType: 'image/webp',
      stream: Readable.from(['two']),
    });

    expect(second.photoUrl).not.toBe(first.photoUrl);
    expect(savedUrls).toEqual([second.photoUrl]);
  });

  it('rejects an unsupported mime type', async () => {
    const { setMemberPhoto } = build();

    await expect(
      setMemberPhoto({
        memberId: MEMBER_ID,
        mimeType: 'application/pdf',
        stream: Readable.from(['nope']),
      }),
    ).rejects.toBeInstanceOf(InvalidProfilePhotoError);
  });
});
