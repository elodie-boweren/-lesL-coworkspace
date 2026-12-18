const { createGlobalSearch } = require('../src/search/application/globalSearch');
const { Space } = require('../src/catalog/domain/space');
const { Equipment } = require('../src/catalog/domain/equipment');

const MEMBER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function desk(name, extras = {}) {
  return new Space({
    id: extras.id ?? 'space-desk',
    name,
    spaceType: 'DESK',
    capacity: 1,
    isArchived: extras.isArchived ?? false,
    equipment: extras.equipment ?? [],
  });
}

function room(name, extras = {}) {
  return new Space({
    id: extras.id ?? 'space-room',
    name,
    spaceType: 'MEETING_ROOM',
    capacity: 4,
    equipment: extras.equipment ?? [],
  });
}

describe('GlobalSearch', () => {
  it('matches spaces by name ignoring case and accents', async () => {
    const globalSearch = createGlobalSearch({
      listSpaces: async () => [desk('Poste 01'), room('Salle Ada')],
      listMyBookings: async () => [],
    });

    const result = await globalSearch({ q: 'salle ada', memberId: MEMBER_ID });

    expect(result.spaces.map((s) => s.name)).toEqual(['Salle Ada']);
  });

  it('matches spaces by equipment label', async () => {
    const projector = new Equipment({ id: 'eq-1', label: 'Vidéoprojecteur' });
    const globalSearch = createGlobalSearch({
      listSpaces: async () => [room('Salle Turing', { equipment: [projector] }), desk('Poste 01')],
      listMyBookings: async () => [],
    });

    const result = await globalSearch({ q: 'videoprojecteur', memberId: MEMBER_ID });

    expect(result.spaces.map((s) => s.name)).toEqual(['Salle Turing']);
  });

  it('matches the member bookings by space name or title', async () => {
    const globalSearch = createGlobalSearch({
      listSpaces: async () => [],
      listMyBookings: async () => [
        {
          id: 'b1',
          spaceName: 'Salle Ada',
          title: 'Daily',
        },
        {
          id: 'b2',
          spaceName: 'Poste 01',
          title: 'Focus',
        },
      ],
    });

    const bySpace = await globalSearch({ q: 'ada', memberId: MEMBER_ID });
    const byTitle = await globalSearch({ q: 'focus', memberId: MEMBER_ID });

    expect(bySpace.bookings.map((b) => b.id)).toEqual(['b1']);
    expect(byTitle.bookings.map((b) => b.id)).toEqual(['b2']);
  });

  it('asks listSpaces with the archived flag', async () => {
    const listSpaces = jest.fn(async () => []);
    const globalSearch = createGlobalSearch({
      listSpaces,
      listMyBookings: async () => [],
    });

    await globalSearch({ q: 'poste', memberId: MEMBER_ID, includeArchived: true });

    expect(listSpaces).toHaveBeenCalledWith({ includeArchived: true });
  });
});
