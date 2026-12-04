/**
 * @typedef {object} PasswordHasher
 * @property {(plain: string) => Promise<string>} hash
 * @property {(hash: string, plain: string) => Promise<boolean>} verify
 *
 * @typedef {object} MemberRepository
 * @property {(id: string) => Promise<import('./member').Member|null>} findById
 * @property {(email: import('./emailAddress').EmailAddress) => Promise<import('./member').Member|null>} findByEmail
 * @property {(member: import('./member').Member) => Promise<void>} create
 * @property {(member: import('./member').Member) => Promise<void>} update
 *
 * @typedef {{ id: string, memberId: string, purpose: 'EMAIL_VERIFICATION'|'PASSWORD_RESET',
 *             tokenHash: string, expiresAt: Date, usedAt: Date|null }} AuthTokenRecord
 *
 * @typedef {object} AuthTokenRepository
 * @property {(token: AuthTokenRecord) => Promise<void>} create
 * @property {(tokenHash: string, purpose: string) => Promise<AuthTokenRecord|null>} findByHash
 * @property {(id: string, usedAt: Date) => Promise<void>} markUsed
 *
 * @typedef {object} TokenGenerator
 * @property {() => { raw: string, hash: string }} generate
 * @property {(raw: string) => string} hash
 */

function assertPasswordHasher(h) {
  if (!h || typeof h.hash !== 'function' || typeof h.verify !== 'function') {
    throw new TypeError('passwordHasher must implement hash() and verify()');
  }
}

module.exports = { assertPasswordHasher };
