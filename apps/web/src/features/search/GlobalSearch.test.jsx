import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../../test/renderWithRouter.jsx';

const SPACES = [
  { id: 'desk-1', name: 'Poste 01', spaceType: 'DESK', capacity: 1, equipment: [] },
  {
    id: 'room-1',
    name: 'Salle Ada',
    spaceType: 'MEETING_ROOM',
    capacity: 4,
    equipment: [{ id: 'eq-1', label: 'Écran' }],
  },
];

const BOOKINGS = [
  {
    id: 'booking-1',
    spaceId: 'room-1',
    spaceName: 'Salle Ada',
    startsAt: '2027-03-16T13:00:00.000Z',
    endsAt: '2027-03-16T14:00:00.000Z',
    status: 'CONFIRMED',
    title: 'Daily Ada',
  },
];

function mockSearchFetch({ search } = {}) {
  return vi.fn().mockImplementation((url) => {
    const path = String(url);
    if (path.startsWith('/api/search')) {
      return Promise.resolve(
        jsonResponse(
          search ?? {
            query: 'ada',
            spaces: [SPACES[1]],
            bookings: BOOKINGS,
          },
        ),
      );
    }
    if (path.includes('/occupancy')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/availability/week')) {
      return Promise.resolve(jsonResponse({ slots: [] }));
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(jsonResponse(SPACES));
    }
    if (path === '/api/bookings') {
      return Promise.resolve(jsonResponse(BOOKINGS));
    }
    return Promise.resolve(jsonResponse({}));
  });
}

describe('GlobalSearch', () => {
  it('queries GET /search and lists matching spaces and bookings', async () => {
    const fetchMock = mockSearchFetch();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    await user.type(screen.getByRole('combobox', { name: /rechercher un espace/i }), 'ada');

    const panel = await screen.findByRole('listbox', { name: /résultats de recherche/i });
    expect(
      await within(panel).findByRole('option', { name: 'Salle Ada', exact: true }),
    ).toBeInTheDocument();
    expect(within(panel).getByRole('option', { name: /daily ada/i })).toBeInTheDocument();

    const searchCall = fetchMock.mock.calls.find(([url]) => String(url).startsWith('/api/search'));
    expect(searchCall?.[0]).toBe('/api/search?q=ada');
    expect(searchCall?.[1].headers.Authorization).toBe('Bearer test-token');
  });

  it('opens the selected space on the floor plan', async () => {
    vi.stubGlobal('fetch', mockSearchFetch());
    const user = userEvent.setup();
    const { router } = renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    await user.type(screen.getByRole('combobox', { name: /rechercher un espace/i }), 'ada');
    await user.click(await screen.findByRole('option', { name: 'Salle Ada', exact: true }));

    expect(router.state.location.pathname).toBe('/plan');
    expect(router.state.location.search).toBe('?espace=room-1');
    const detail = screen.getByRole('complementary', { name: /détail de l'espace/i });
    expect(await within(detail).findByRole('heading', { name: 'Salle Ada' })).toBeInTheDocument();
  });

  it('opens the selected booking on my bookings', async () => {
    vi.stubGlobal('fetch', mockSearchFetch());
    const user = userEvent.setup();
    const { router } = renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    await user.type(screen.getByRole('combobox', { name: /rechercher un espace/i }), 'ada');
    await user.click(await screen.findByRole('option', { name: /daily ada/i }));

    expect(router.state.location.pathname).toBe('/mes-reservations');
    expect(router.state.location.search).toBe('?reservation=booking-1');
    expect(await screen.findByRole('heading', { name: 'Salle Ada' })).toBeInTheDocument();
  });

  it('shows an empty state when nothing matches', async () => {
    vi.stubGlobal('fetch', mockSearchFetch({ search: { query: 'xyz', spaces: [], bookings: [] } }));
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    await user.type(screen.getByRole('combobox', { name: /rechercher un espace/i }), 'xyz');

    expect(await screen.findByText(/aucun résultat pour « xyz »/i)).toBeInTheDocument();
  });
});
