import { nextFreeSlots } from './nextFreeSlots.js';

describe('nextFreeSlots', () => {
  it('returns free gaps for today and tomorrow from busy slots', () => {
    const now = new Date('2027-03-15T09:00:00.000Z'); // 10:00 Paris (CET)
    const slots = nextFreeSlots({
      now,
      busySlots: [
        {
          startsAt: '2027-03-15T10:00:00.000Z', // 11:00–13:00 Paris
          endsAt: '2027-03-15T12:00:00.000Z',
        },
        {
          startsAt: '2027-03-16T08:00:00.000Z', // 09:00–12:00 Paris tomorrow
          endsAt: '2027-03-16T11:00:00.000Z',
        },
      ],
      limit: 2,
    });

    expect(slots).toHaveLength(2);
    expect(slots[0].label).toMatch(/aujourd'hui · 10:00 à 11:00/);
    expect(slots[1].label).toMatch(/aujourd'hui · 13:00 à 19:00/);
  });

  it('skips past gaps on the current day', () => {
    const now = new Date('2027-03-15T14:00:00.000Z'); // 15:00 Paris
    const slots = nextFreeSlots({
      now,
      busySlots: [],
      limit: 2,
    });

    expect(slots[0].label).toMatch(/aujourd'hui · 15:00 à 19:00/);
    expect(slots[1].label).toMatch(/demain · 09:00 à 19:00/);
  });
});
