import {
  addDaysIso,
  formatParisSlot,
  formatParisTime,
  formatParisTimeRange,
  formatParisWeekLabel,
  isoInstantToFrDate,
  isoInstantToParisTime,
  normalizeTimeInput,
  parisWallTimeToUtcDate,
  startOfParisWeek,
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

  it('accepts flexible hour inputs when building ISO instants', () => {
    expect(toIsoDateTime('18/12/2026', '9')).toBe('2026-12-18T08:00:00.000Z');
    expect(toIsoDateTime('18/12/2026', '9h30')).toBe('2026-12-18T08:30:00.000Z');
  });

  it('normalizes flexible 24h time strings to HH:mm', () => {
    expect(normalizeTimeInput('9')).toBe('09:00');
    expect(normalizeTimeInput('9:00')).toBe('09:00');
    expect(normalizeTimeInput('9h')).toBe('09:00');
    expect(normalizeTimeInput('9h30')).toBe('09:30');
    expect(normalizeTimeInput('930')).toBe('09:30');
    expect(normalizeTimeInput('13:05')).toBe('13:05');
    expect(normalizeTimeInput('25')).toBeNull();
  });

  it('formats stored UTC instants back in Europe/Paris', () => {
    expect(formatParisSlot('2026-12-18T09:00:00.000Z', '2026-12-18T10:00:00.000Z')).toMatch(
      /10:00.*11:00/,
    );
    expect(formatParisTime('2026-12-18T09:00:00.000Z')).toBe('10:00');
    expect(formatParisTimeRange('2026-12-18T09:00:00.000Z', '2026-12-18T10:00:00.000Z')).toBe(
      '10:00–11:00',
    );
    expect(isoInstantToFrDate('2026-12-18T09:00:00.000Z')).toBe('18/12/2026');
    expect(isoInstantToParisTime('2026-12-18T09:00:00.000Z')).toBe('10:00');
  });

  it('computes Paris week start and labels', () => {
    // Wednesday 18/03/2026 → Monday 16/03/2026
    expect(startOfParisWeek('2026-03-18T12:00:00.000Z')).toBe('2026-03-16');
    expect(addDaysIso('2026-03-16', 5)).toBe('2026-03-21');
    expect(formatParisWeekLabel('2026-03-16')).toMatch(/semaine du/i);
  });
});
