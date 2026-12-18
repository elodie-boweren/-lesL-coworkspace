const { createWriteStream, promises: fs } = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { randomUUID } = require('node:crypto');

const ALLOWED_MIME = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function createLocalMemberPhotoStorage({
  rootDir = path.join(process.cwd(), 'uploads'),
  publicPath = '/uploads',
} = {}) {
  const membersDir = path.join(rootDir, 'members');

  return {
    allowedMimeTypes: [...ALLOWED_MIME.keys()],

    async ensureReady() {
      await fs.mkdir(membersDir, { recursive: true });
    },

    extensionFor(mimeType) {
      return ALLOWED_MIME.get(mimeType) ?? null;
    },

    async save({ memberId, mimeType, stream }) {
      const extension = this.extensionFor(mimeType);
      if (!extension) {
        const { InvalidProfilePhotoError } = require('../domain/errors');
        throw new InvalidProfilePhotoError();
      }
      await this.ensureReady();
      const fileName = `${memberId}-${randomUUID()}.${extension}`;
      const absolutePath = path.join(membersDir, fileName);
      await pipeline(stream, createWriteStream(absolutePath));
      return `${publicPath}/members/${fileName}`;
    },

    async remove(photoUrl) {
      if (!photoUrl || typeof photoUrl !== 'string') return;
      const prefix = `${publicPath}/members/`;
      if (!photoUrl.startsWith(prefix)) return;
      const fileName = photoUrl.slice(prefix.length);
      if (
        !fileName ||
        fileName.includes('..') ||
        fileName.includes('/') ||
        fileName.includes('\\')
      ) {
        return;
      }
      try {
        await fs.unlink(path.join(membersDir, fileName));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },

    get rootDir() {
      return rootDir;
    },
  };
}

module.exports = { createLocalMemberPhotoStorage, ALLOWED_MIME };
