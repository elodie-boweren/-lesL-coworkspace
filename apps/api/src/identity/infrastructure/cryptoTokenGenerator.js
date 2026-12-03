const { randomBytes, createHash } = require('node:crypto');

function createCryptoTokenGenerator() {
  const hash = (raw) => createHash('sha256').update(raw).digest('hex');
  return {
    generate() {
      const raw = randomBytes(32).toString('base64url');
      return { raw, hash: hash(raw) };
    },
    hash,
  };
}

module.exports = { createCryptoTokenGenerator };
