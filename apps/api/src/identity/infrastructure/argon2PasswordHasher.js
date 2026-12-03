const argon2 = require('argon2');

function createArgon2PasswordHasher() {
  return {
    hash: (plain) => argon2.hash(plain, { type: argon2.argon2id }),
    verify: (hash, plain) => argon2.verify(hash, plain),
  };
}

module.exports = { createArgon2PasswordHasher };
