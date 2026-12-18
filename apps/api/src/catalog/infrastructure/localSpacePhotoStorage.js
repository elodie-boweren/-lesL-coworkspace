const { createWriteStream, promises: fs } = require('node:fs');
const path = require('node:path');
const { pipeline } = require('node:stream/promises');
const { randomUUID } = require('node:crypto');

const ALLOWED_MIME = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

function createLocalSpacePhotoStorage({
  rootDir = path.join(process.cwd(), 'uploads'),
  publicPath = '/uploads',
} = {}) {
  const spacesDir = path.join(rootDir, 'spaces');

  return {
    allowedMimeTypes: [...ALLOWED_MIME.keys()],

    async ensureReady() {
      await fs.mkdir(spacesDir, { recursive: true });
    },

    extensionFor(mimeType) {
      return ALLOWED_MIME.get(mimeType) ?? null;
    },

    /** Persist a multipart file stream; returns the public URL path. */
    async save({ spaceId, mimeType, stream }) {
      const extension = this.extensionFor(mimeType);
      if (!extension) {
        const { InvalidSpacePhotoError } = require('../domain/errors');
        throw new InvalidSpacePhotoError();
      }
      await this.ensureReady();
      const fileName = `${spaceId}-${randomUUID()}.${extension}`;
      const absolutePath = path.join(spacesDir, fileName);
      await pipeline(stream, createWriteStream(absolutePath));
      return `${publicPath}/spaces/${fileName}`;
    },

    /** Best-effort delete of a previously stored local photo. */
    async remove(photoUrl) {
      if (!photoUrl || typeof photoUrl !== 'string') return;
      const prefix = `${publicPath}/spaces/`;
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
        await fs.unlink(path.join(spacesDir, fileName));
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
    },

    get rootDir() {
      return rootDir;
    },
  };
}

module.exports = { createLocalSpacePhotoStorage, ALLOWED_MIME };
