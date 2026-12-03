/**
 * Base class for all business rule violations.
 * Must stay framework-agnostic: the HTTP layer maps it to a status code.
 */
class DomainError extends Error {
  /**
   * @param {string} code    Stable machine-readable code (e.g. 'BOOKING_OVERLAP')
   * @param {string} message Human-readable message (French, shown to users)
   * @param {object} [details]
   */
  constructor(code, message, details = undefined) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;
  }
}

module.exports = { DomainError };
