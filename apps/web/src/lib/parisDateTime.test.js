import {
  formatParisSlot,
  formatParisTime,
  formatParisTimeRange,
  parisWallTimeToUtcDate,
  toIsoDateTime,
} from './parisDateTime.js';

describe('parisDateTime', () => {
  it('converts a Paris winter wall clock to the correct UTC instant', () => {
    // 18/12/2026 10:00 Europe/Paris (CET, UTC+1) → 09:00Z
    expect(toIsoDateTime('18/12/2026', '10:00')).toBe('2026-12-18T09:00:00.000Z');
    expect(parisWallTimeToUtcDate(2026, 12, 18, 10, 0).toISOString()).toBe(
      '2026-12-18T09:00:00.000Z',
    );
  });

  it('converts a Paris summer wall clock to the correct UTC instant', () => {
    // 15/07/2026 10:00 Europe/Paris (CEST, UTC+2) → 08:00Z
    expect(toIsoDateTime('15/07/2026', '10:00')).toBe('2026-07-15T08:00:00.000Z');
  });

  it('formats stored UTC instants back in Europe/Paris', () => {
    expect(formatParisSlot('2026-12-18T09:00:00.000Z', '2026-12-18T10:00:00.000Z')).toMatch(
      /10:00.*11:00/,
    );
    expect(formatParisTime('2026-12-18T09:00:00.000Z')).toBe('10:00');
    expect(formatParisTimeRange('2026-12-18T09:00:00.000Z', '2026-12-18T10:00:00.000Z')).toBe(
      '10:00–11:00',
    );
  });
});
