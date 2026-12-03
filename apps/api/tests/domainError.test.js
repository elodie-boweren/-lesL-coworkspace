const { DomainError } = require('../src/shared/domainError');

describe('DomainError', () => {
  it('keeps code, message and name', () => {
    const err = new DomainError('BOOKING_OVERLAP', 'Créneau déjà réservé');
    expect(err).toBeInstanceOf(Error);
    expect(err.code).toBe('BOOKING_OVERLAP');
    expect(err.message).toBe('Créneau déjà réservé');
    expect(err.name).toBe('DomainError');
  });

  it('uses the subclass name', () => {
    class BookingOverlap extends DomainError {}
    expect(new BookingOverlap('X', 'y').name).toBe('BookingOverlap');
  });
});
