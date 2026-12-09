import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

const SPACES = [
  { id: 'desk-1', name: 'Poste 01', spaceType: 'DESK', capacity: 1 },
  { id: 'room-1', name: 'Salle Ada', spaceType: 'MEETING_ROOM', capacity: 4 },
];

function mockSpacesFetch(spaces = SPACES) {
  return vi.fn().mockImplementation((url) => {
    if (String(url).includes('/spaces')) {
      return Promise.resolve(jsonResponse(spaces));
    }
    return Promise.resolve(jsonResponse({}));
  });
}

// Red TDD handoff: `.fails` = expected until space cards + book form exist. Remove `.fails` when green.
describe('FloorPlanPage (acceptance SC-A01 / list spaces)', () => {
  it.fails('loads active spaces from the API and shows their names', async () => {
    const fetchMock = mockSpacesFetch();
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/plan', { member: MEMBER });

    expect(await screen.findByText('Poste 01')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada')).toBeInTheDocument();

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/spaces');
    expect(options.headers.Authorization).toBe('Bearer test-token');
  });

  it.fails('filters meeting rooms via GET /spaces?type=MEETING_ROOM', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse(SPACES))
      .mockResolvedValueOnce(jsonResponse([SPACES[1]]));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    await user.click(screen.getByRole('button', { name: /salles/i }));

    expect(await screen.findByText('Salle Ada')).toBeInTheDocument();
    expect(screen.queryByText('Poste 01')).not.toBeInTheDocument();

    const filteredCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('type=MEETING_ROOM'),
    );
    expect(filteredCall?.[0]).toBe('/api/spaces?type=MEETING_ROOM');
  });

  it.fails('explains when the catalog cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithRouter('/plan', { member: MEMBER });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/i);
  });
});

describe('FloorPlanPage book form (acceptance BK-A01)', () => {
  async function openBookForm(user) {
    await screen.findByText('Poste 01');
    await user.click(screen.getByRole('button', { name: /réserver poste 01/i }));
  }

  it.fails('posts a booking and confirms success', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url).includes('/spaces') &&
        (!options || options.method === 'GET' || !options.method)
      ) {
        return Promise.resolve(jsonResponse(SPACES));
      }
      if (String(url) === '/api/bookings' && options?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              id: 'booking-1',
              spaceId: 'desk-1',
              memberId: MEMBER.id,
              status: 'CONFIRMED',
            },
            201,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    await user.type(within(form).getByLabelText(/date/i), '2027-03-15');
    await user.type(within(form).getByLabelText(/début/i), '10:00');
    await user.type(within(form).getByLabelText(/fin/i), '11:00');
    await user.click(within(form).getByRole('button', { name: /confirmer/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/réservation confirmée/i);

    const bookCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings' && options?.method === 'POST',
    );
    expect(bookCall).toBeTruthy();
    expect(JSON.parse(bookCall[1].body)).toEqual(
      expect.objectContaining({
        spaceId: 'desk-1',
      }),
    );
    expect(bookCall[1].headers.Authorization).toBe('Bearer test-token');
  });

  it.fails('shows a conflict when the slot is already taken', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url).includes('/spaces') &&
        (!options || options.method === 'GET' || !options.method)
      ) {
        return Promise.resolve(jsonResponse(SPACES));
      }
      if (String(url) === '/api/bookings' && options?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              code: 'SLOT_ALREADY_BOOKED',
              message: 'Ce créneau est déjà réservé.',
            },
            409,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    await user.type(within(form).getByLabelText(/date/i), '2027-03-15');
    await user.type(within(form).getByLabelText(/début/i), '10:00');
    await user.type(within(form).getByLabelText(/fin/i), '11:00');
    await user.click(within(form).getByRole('button', { name: /confirmer/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/déjà réservé/i);
  });
});
