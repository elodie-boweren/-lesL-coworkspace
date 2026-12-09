import { screen } from '@testing-library/react';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

const BOOKINGS = [
  {
    id: 'booking-1',
    spaceId: 'desk-1',
    spaceName: 'Poste 01',
    startsAt: '2027-03-15T09:00:00.000Z',
    endsAt: '2027-03-15T10:00:00.000Z',
    status: 'CONFIRMED',
  },
  {
    id: 'booking-2',
    spaceId: 'room-1',
    spaceName: 'Salle Ada',
    startsAt: '2027-03-16T13:00:00.000Z',
    endsAt: '2027-03-16T14:00:00.000Z',
    status: 'CONFIRMED',
  },
];

// Red TDD handoff: `.fails` = expected until MyBookingsPage is implemented. Remove `.fails` when green.
describe('MyBookingsPage (acceptance BK-A16)', () => {
  it.fails('lists only the member bookings from GET /bookings', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(BOOKINGS));
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText('Poste 01')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada')).toBeInTheDocument();

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/bookings');
    expect(options.headers.Authorization).toBe('Bearer test-token');
  });

  it.fails('shows an empty state when the member has no bookings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText(/aucune réservation/i)).toBeInTheDocument();
  });

  it.fails('explains when the bookings cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/i);
  });
});
