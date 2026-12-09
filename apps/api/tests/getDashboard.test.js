const { createGetDashboard } = require('../src/reporting/application/getDashboard');

const at = (time, day = '2027-03-15') => new Date(`${day}T${time}:00+01:00`);

/**
 * AD-A03: admin dashboard — today's booking count + weekly occupancy rate.
 * Occupancy = booked confirmed hours / available hours for the week.
 */
describe('GetDashboard (acceptance AD-A03)', () => {
  it('returns today’s booking count and weekly occupancy', async () => {
    const now = at('12:00', '2027-03-15'); // Monday
    const getDashboard = createGetDashboard({
      bookingStats: {
        async countConfirmedStartingOn(day) {
          expect(day.toISOString().startsWith('2027-03-15')).toBe(true);
          return 3;
        },
        async sumConfirmedBookedHoursBetween(from, to) {
          expect(from).toEqual(at('00:00', '2027-03-15'));
          expect(to).toEqual(at('00:00', '2027-03-22'));
          return 20;
        },
      },
      catalogStats: {
        async countBookableSpaces() {
          return 5;
        },
      },
      // 5 spaces × 10h/day (09–19) × 7 days = 350 available hours
      openingHoursPerDay: 10,
      now: () => now,
    });

    const dashboard = await getDashboard();

    expect(dashboard).toEqual({
      todayBookingsCount: 3,
      weeklyOccupancyRate: 20 / 350,
      week: {
        from: at('00:00', '2027-03-15').toISOString(),
        to: at('00:00', '2027-03-22').toISOString(),
      },
    });
  });

  it('returns zero occupancy when nothing is booked', async () => {
    const getDashboard = createGetDashboard({
      bookingStats: {
        async countConfirmedStartingOn() {
          return 0;
        },
        async sumConfirmedBookedHoursBetween() {
          return 0;
        },
      },
      catalogStats: {
        async countBookableSpaces() {
          return 2;
        },
      },
      openingHoursPerDay: 10,
      now: () => at('09:00', '2027-03-16'),
    });

    const dashboard = await getDashboard();

    expect(dashboard.todayBookingsCount).toBe(0);
    expect(dashboard.weeklyOccupancyRate).toBe(0);
  });
});
