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

const MIXED_BOOKINGS = [
  ...BOOKINGS,
  {
    id: 'booking-past',
    spaceId: 'desk-2',
    spaceName: 'Poste 02',
    startsAt: '2026-01-10T09:00:00.000Z',
    endsAt: '2026-01-10T10:00:00.000Z',
    status: 'CONFIRMED',
  },
  {
    id: 'booking-cancelled',
    spaceId: 'room-2',
    spaceName: 'Salle Turing',
    startsAt: '2027-04-01T09:00:00.000Z',
    endsAt: '2027-04-01T10:00:00.000Z',
    status: 'CANCELLED',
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

  it('splits upcoming and past bookings into tabs', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(new Date('2027-03-01T12:00:00.000Z'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(MIXED_BOOKINGS)));
    const user = userEvent.setup();
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText('Poste 01')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada')).toBeInTheDocument();
    expect(screen.queryByText('Poste 02')).not.toBeInTheDocument();
    expect(screen.queryByText('Salle Turing')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /passées/i }));

    expect(await screen.findByText('Poste 02')).toBeInTheDocument();
    expect(screen.getByText('Salle Turing')).toBeInTheDocument();
    expect(screen.getByText('Terminée')).toBeInTheDocument();
    expect(screen.getAllByText('Annulée').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Poste 01')).not.toBeInTheDocument();

    const cancelledCard = screen.getByText('Salle Turing').closest('li');
    expect(cancelledCard.className).toMatch(/cardCancelled/);

    vi.useRealTimers();
  });

  it('marks imminent bookings as locked and hides modify/cancel', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    // booking-1 starts 09:00Z → lock after 08:00Z
    vi.setSystemTime(new Date('2027-03-15T08:30:00.000Z'));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(BOOKINGS)));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const imminentCard = (await screen.findByText('Poste 01')).closest('li');
    expect(within(imminentCard).getByText('Confirmée')).toBeInTheDocument();
    expect(within(imminentCard).getByText(/modification fermée/i)).toBeInTheDocument();
    expect(
      within(imminentCard).queryByRole('button', { name: /^modifier$/i }),
    ).not.toBeInTheDocument();
    expect(
      within(imminentCard).queryByRole('button', { name: /^annuler$/i }),
    ).not.toBeInTheDocument();
    expect(imminentCard.className).toMatch(/cardImminent/);

    const openCard = screen.getByText('Salle Ada').closest('li');
    expect(within(openCard).getByRole('button', { name: /^modifier$/i })).toBeInTheDocument();
    expect(within(openCard).getByRole('button', { name: /^annuler$/i })).toBeInTheDocument();

    vi.useRealTimers();
  });

  it('reschedules a booking via PATCH /bookings/:id', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url) === '/api/bookings' &&
        (!options || !options.method || options.method === 'GET')
      ) {
        return Promise.resolve(jsonResponse(BOOKINGS));
      }
      if (String(url) === '/api/bookings/booking-1' && options?.method === 'PATCH') {
        return Promise.resolve(
          jsonResponse({
            ...BOOKINGS[0],
            startsAt: '2027-03-15T11:00:00.000Z',
            endsAt: '2027-03-15T12:00:00.000Z',
          }),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const card = (await screen.findByText('Poste 01')).closest('li');
    await user.click(within(card).getByRole('button', { name: /^modifier$/i }));

    const form = within(card).getByRole('form', { name: /modifier poste 01/i });
    await user.clear(within(form).getByLabelText(/^début$/i));
    await user.type(within(form).getByLabelText(/^début$/i), '12:00');
    await user.clear(within(form).getByLabelText(/^fin$/i));
    await user.type(within(form).getByLabelText(/^fin$/i), '13:00');
    await user.click(within(form).getByRole('button', { name: /^enregistrer$/i }));

    const patchCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings/booking-1' && options?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(patchCall[1].body)).toEqual({
      startsAt: '2027-03-15T11:00:00.000Z',
      endsAt: '2027-03-15T12:00:00.000Z',
    });
  });

  it('shows the API conflict message when the new slot is taken', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url) === '/api/bookings' &&
        (!options || !options.method || options.method === 'GET')
      ) {
        return Promise.resolve(jsonResponse(BOOKINGS));
      }
      if (String(url) === '/api/bookings/booking-1' && options?.method === 'PATCH') {
        return Promise.resolve(
          jsonResponse(
            {
              code: 'SLOT_ALREADY_BOOKED',
              message: 'Cet espace est déjà réservé sur ce créneau.',
            },
            409,
          ),
        );
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const card = (await screen.findByText('Poste 01')).closest('li');
    await user.click(within(card).getByRole('button', { name: /^modifier$/i }));
    const form = within(card).getByRole('form', { name: /modifier poste 01/i });
    await user.click(within(form).getByRole('button', { name: /^enregistrer$/i }));

    expect(await within(form).findByRole('alert')).toHaveTextContent(
      /déjà réservé sur ce créneau/i,
    );
  });

  it('shows an empty state when the member has no upcoming bookings', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse([
          {
            id: 'booking-cancelled',
            spaceId: 'room-2',
            spaceName: 'Salle Turing',
            startsAt: '2027-04-01T09:00:00.000Z',
            endsAt: '2027-04-01T10:00:00.000Z',
            status: 'CANCELLED',
          },
        ]),
      ),
    );
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByText(/aucune réservation à venir/i)).toBeInTheDocument();
  });

  it('explains when the bookings cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithRouter('/mes-reservations', { member: MEMBER });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/i);
  });

  it('sends later invitations for a meeting-room booking', async () => {
    const roomBooking = {
      ...BOOKINGS[1],
      spaceType: 'MEETING_ROOM',
      inviteeIds: [],
    };
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      const path = String(url);
      if (path === '/api/bookings' && (!options || !options.method || options.method === 'GET')) {
        return Promise.resolve(jsonResponse([roomBooking]));
      }
      if (path.includes('/members/directory')) {
        return Promise.resolve(
          jsonResponse([{ id: 'colleague-1', firstName: 'Grace', lastName: 'Hopper' }]),
        );
      }
      if (path === '/api/bookings/booking-2/invitations' && options?.method === 'POST') {
        return Promise.resolve(jsonResponse({ bookingId: 'booking-2', invitedCount: 1 }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/mes-reservations', { member: MEMBER });

    const card = (await screen.findByText('Salle Ada')).closest('li');
    expect(within(card).queryByRole('button', { name: /^inviter$/i })).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: /^inviter$/i }));
    await user.click(await within(card).findByRole('checkbox', { name: /grace hopper/i }));
    await user.click(within(card).getByRole('button', { name: /envoyer les invitations/i }));

    const inviteCall = fetchMock.mock.calls.find(
      ([url, options]) =>
        url === '/api/bookings/booking-2/invitations' && options?.method === 'POST',
    );
    expect(inviteCall).toBeTruthy();
    expect(JSON.parse(inviteCall[1].body)).toEqual({ inviteeIds: ['colleague-1'] });
  });

  it('highlights the booking from the search URL', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse(BOOKINGS)));
    renderWithRouter('/mes-reservations?reservation=booking-2', { member: MEMBER });

    const card = await screen.findByRole('heading', { name: 'Salle Ada' });
    expect(card.closest('li')).toHaveAttribute('aria-current', 'true');
  });
});
