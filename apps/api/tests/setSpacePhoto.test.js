const { Readable } = require('node:stream');
const { Space } = require('../src/catalog/domain/space');
const { SpaceType } = require('../src/catalog/domain/spaceType');
const { InvalidSpacePhotoError } = require('../src/catalog/domain/errors');
const {
  createInMemorySpaceRepository,
} = require('../src/catalog/infrastructure/inMemorySpaceRepository');
const { createSetSpacePhoto } = require('../src/catalog/application/setSpacePhoto');
const { createClearSpacePhoto } = require('../src/catalog/application/clearSpacePhoto');

describe('setSpacePhoto / clearSpacePhoto', () => {
  const space = Space.create({
    id: 'space-1',
    name: 'Salle Photo',
    spaceType: SpaceType.MEETING_ROOM,
    capacity: 4,
  });

  function build({ savedUrls = [] } = {}) {
    const spaceRepository = createInMemorySpaceRepository([space]);
    const spacePhotoStorage = {
      async save({ spaceId, mimeType }) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
          throw new InvalidSpacePhotoError();
        }
        const url = `/uploads/spaces/${spaceId}-test.jpg`;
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
      setSpacePhoto: createSetSpacePhoto({ spaceRepository, spacePhotoStorage }),
      clearSpacePhoto: createClearSpacePhoto({ spaceRepository, spacePhotoStorage }),
      spaceRepository,
    };
  }

  it('stores a photo URL on the space', async () => {
    const { setSpacePhoto, spaceRepository } = build();
    const updated = await setSpacePhoto({
      spaceId: space.id,
      mimeType: 'image/jpeg',
      stream: Readable.from([Buffer.from('fake')]),
    });
    expect(updated.photoUrl).toMatch(/^\/uploads\/spaces\//);
    expect((await spaceRepository.findById(space.id)).photoUrl).toBe(updated.photoUrl);
  });

  it('rejects unsupported mime types', async () => {
    const { setSpacePhoto } = build();
    await expect(
      setSpacePhoto({
        spaceId: space.id,
        mimeType: 'application/pdf',
        stream: Readable.from([Buffer.from('fake')]),
      }),
    ).rejects.toBeInstanceOf(InvalidSpacePhotoError);
  });

  it('clears the photo and asks storage to remove the file', async () => {
    const savedUrls = [];
    const { setSpacePhoto, clearSpacePhoto } = build({ savedUrls });
    await setSpacePhoto({
      spaceId: space.id,
      mimeType: 'image/png',
      stream: Readable.from([Buffer.from('fake')]),
    });
    expect(savedUrls).toHaveLength(1);

    const cleared = await clearSpacePhoto({ spaceId: space.id });
    expect(cleared.photoUrl).toBeNull();
    expect(savedUrls).toHaveLength(0);
  });
});
