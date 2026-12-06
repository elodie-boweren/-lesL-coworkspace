const { TimeSlot } = require('../src/booking/domain/timeSlot');

// Winter dates in Paris are UTC+01:00
const at = (time, day = '2027-03-15') => `${day}T${time}:00+01:00`;
const slot = (start, end) => TimeSlot.create({ start: at(start), end: at(end) });
const withCode = (code) => expect.objectContaining({ code });

describe('TimeSlot.create', () => {
  it('creates a valid slot and exposes its duration', () => {
    expect(slot('10:00', '11:30').durationInMinutes()).toBe(90);
  });

  it.each([
    ['11:00', '10:00'],
    ['10:00', '10:00'],
  ])('rejects %s → %s because end must be after start (BK-01)', (start, end) => {
    expect(() => slot(start, end)).toThrow(withCode('INVALID_TIME_SLOT'));
  });

  it.each([undefined, null, 'not-a-date'])('rejects an invalid start %p', (start) => {
    expect(() => TimeSlot.create({ start, end: at('11:00') })).toThrow(
      withCode('INVALID_TIME_SLOT'),
    );
  });

  it.each([
    ['10:00', '10:14'],
    ['10:00', '14:01'],
  ])('rejects %s → %s (duration between 15 min and 4 h)', (start, end) => {
    expect(() => slot(start, end)).toThrow(withCode('INVALID_BOOKING_DURATION'));
  });

  it.each([
    ['10:00', '10:15'],
    ['10:00', '14:00'],
  ])('accepts boundary duration %s → %s', (start, end) => {
    expect(() => slot(start, end)).not.toThrow();
  });

  it.each([
    ['08:45', '09:30'],
    ['18:30', '19:15'],
  ])('rejects %s → %s outside opening hours (BK-10)', (start, end) => {
    expect(() => slot(start, end)).toThrow(withCode('OUTSIDE_OPENING_HOURS'));
  });

  it.each([
    ['09:00', '10:00'],
    ['18:00', '19:00'],
  ])('accepts %s → %s on the opening boundaries', (start, end) => {
    expect(() => slot(start, end)).not.toThrow();
  });

  it('checks opening hours in Paris time, including daylight saving time', () => {
    // July: Paris = UTC+2, so 07:00Z is 09:00 in Paris → open
    expect(() =>
      TimeSlot.create({ start: '2027-07-15T07:00:00Z', end: '2027-07-15T08:00:00Z' }),
    ).not.toThrow();
    // January: Paris = UTC+1, so 07:00Z is 08:00 in Paris → closed
    expect(() =>
      TimeSlot.create({ start: '2027-01-15T07:00:00Z', end: '2027-01-15T08:00:00Z' }),
    ).toThrow(withCode('OUTSIDE_OPENING_HOURS'));
  });
});

describe('TimeSlot#overlaps', () => {
  const base = slot('10:00', '11:00');

  it.each([
    ['10:30', '11:30', true], // overlaps the end
    ['09:30', '10:30', true], // overlaps the start
    ['10:15', '10:45', true], // inside
    ['09:00', '12:00', true], // contains
    ['10:00', '11:00', true], // identical
    ['11:00', '12:00', false], // back-to-back after: [start, end[
    ['09:00', '10:00', false], // back-to-back before
    ['12:00', '13:00', false], // disjoint
  ])('10:00-11:00 vs %s-%s → %p (symmetric)', (start, end, expected) => {
    const other = slot(start, end);
    expect(base.overlaps(other)).toBe(expected);
    expect(other.overlaps(base)).toBe(expected);
  });
});
