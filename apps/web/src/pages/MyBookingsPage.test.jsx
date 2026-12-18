import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('MyBookingsPage (acceptance BK-A16)', () => {
  it('lists only the member bookings from GET /bookings', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(BOOKINGS));
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText('Poste 01')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada')).toBeInTheDocument();

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/bookings');
    expect(options.headers.Authorization).toBe('Bearer test-token');
  });

  it('cancels a confirmed booking via DELETE /bookings/:id', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url) === '/api/bookings' &&
        (!options || !options.method || options.method === 'GET')
      ) {
        return Promise.resolve(jsonResponse(BOOKINGS));
      }
      if (String(url) === '/api/bookings/booking-1' && options?.method === 'DELETE') {
        return Promise.resolve(jsonResponse({ ...BOOKINGS[0], status: 'CANCELLED' }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const card = (await screen.findByText('Poste 01')).closest('li');
    await user.click(within(card).getByRole('button', { name: /^annuler$/i }));

    const cancelCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings/booking-1' && options?.method === 'DELETE',
    );
    expect(cancelCall).toBeTruthy();
    expect(cancelCall[1].headers.Authorization).toBe('Bearer test-token');
  });

  it('highlights a booking that is currently ongoing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-03-15T09:30:00.000Z'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(BOOKINGS)));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const ongoingCard = (await screen.findByText('Poste 01')).closest('li');
    expect(ongoingCard).toHaveAttribute('aria-current', 'true');
    expect(within(ongoingCard).getByText('En cours')).toBeInTheDocument();
    expect(within(ongoingCard).getByText('En cours maintenant')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada').closest('li')).not.toHaveAttribute('aria-current');

    vi.useRealTimers();
  });

  it('shows an empty state when the member has no bookings', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse([])));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText(/aucune réservation/i)).toBeInTheDocument();
  });

  it('explains when the bookings cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/i);
  });
});
