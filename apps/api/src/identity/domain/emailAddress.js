const { InvalidEmailError } = require('./errors');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class EmailAddress {
  #value;
  constructor(value) {
    this.#value = value;
    Object.freeze(this);
  }

  static create(raw) {
    const normalized = String(raw ?? '')
      .trim()
      .toLowerCase();
    if (normalized.length > 320 || !EMAIL_PATTERN.test(normalized)) {
      throw new InvalidEmailError();
    }
    return new EmailAddress(normalized);
  }

  get value() {
    return this.#value;
  }
  equals(other) {
    return other instanceof EmailAddress && other.value === this.#value;
  }
  toString() {
    return this.#value;
  }
}

module.exports = { EmailAddress };
