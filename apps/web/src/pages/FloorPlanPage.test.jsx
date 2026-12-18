import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

const SPACES = [
  { id: 'desk-1', name: 'Poste 01', spaceType: 'DESK', capacity: 1 },
  { id: 'room-1', name: 'Salle Ada', spaceType: 'MEETING_ROOM', capacity: 4 },
];

function mockSpacesFetch(spaces = SPACES, occupancy = [], weekSlots = []) {
  return vi.fn().mockImplementation((url) => {
    const path = String(url);
    if (path.includes('/occupancy')) {
      return Promise.resolve(jsonResponse(occupancy));
    }
    if (path.includes('/availability/week')) {
      return Promise.resolve(
        jsonResponse({
          spaceId: 'room-1',
          weekStart: '2027-03-15',
          weekEnd: '2027-03-20',
          slots: weekSlots,
        }),
      );
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(jsonResponse(spaces));
    }
    return Promise.resolve(jsonResponse({}));
  });
}

describe('FloorPlanPage (acceptance SC-A01 / list spaces)', () => {
  it('loads active spaces from the API and shows their names', async () => {
    const fetchMock = mockSpacesFetch();
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/plan', { member: MEMBER });

    expect(await screen.findByText('Poste 01')).toBeInTheDocument();
    expect(screen.getByText('Salle Ada')).toBeInTheDocument();

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/spaces');
    expect(options.headers.Authorization).toBe('Bearer test-token');
  });

  it('shows occupied desks from GET /occupancy', async () => {
    vi.stubGlobal(
      'fetch',
      mockSpacesFetch(SPACES, [
        {
          spaceId: 'desk-1',
          status: 'BUSY',
          startsAt: '2026-12-18T09:00:00.000Z',
          endsAt: '2026-12-18T10:00:00.000Z',
        },
      ]),
    );
    renderWithRouter('/plan', { member: MEMBER });

    expect(
      await screen.findByRole('button', { name: /poste 01 — occupé \(jusqu’à 11:00\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /salle ada — libre/i })).toBeInTheDocument();
  });

  it('shows the upcoming slot on rooms marked Réservé bientôt', async () => {
    vi.stubGlobal(
      'fetch',
      mockSpacesFetch(SPACES, [
        {
          spaceId: 'room-1',
          status: 'SOON',
          startsAt: '2026-12-18T13:00:00.000Z',
          endsAt: '2026-12-18T14:00:00.000Z',
        },
      ]),
    );
    renderWithRouter('/plan', { member: MEMBER });

    const room = await screen.findByRole('button', {
      name: /salle ada — réservé bientôt \(14:00–15:00\)/i,
    });
    expect(within(room).getByText('14:00–15:00')).toBeInTheDocument();

    fireEvent.click(room);
    const detail = screen.getByRole('complementary', { name: /détail de l'espace/i });
    expect(within(detail).getByText(/réservée à 14:00/i)).toBeInTheDocument();
    expect(within(detail).getByText(/prochains créneaux libres/i)).toBeInTheDocument();
    expect(within(detail).queryByRole('form', { name: /réserver/i })).not.toBeInTheDocument();
  });

  it('filters meeting rooms via GET /spaces?type=MEETING_ROOM', async () => {
    const fetchMock = vi.fn().mockImplementation((url) => {
      const path = String(url);
      if (path.includes('/occupancy')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (path.includes('/availability/week')) {
        return Promise.resolve(jsonResponse({ slots: [] }));
      }
      if (path.includes('type=MEETING_ROOM')) {
        return Promise.resolve(jsonResponse([SPACES[1]]));
      }
      if (path.includes('/spaces')) {
        return Promise.resolve(jsonResponse(SPACES));
      }
      return Promise.resolve(jsonResponse({}));
    });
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

  it('shows equipment filters only for labels attached to at least one space', async () => {
    const spacesWithEquipment = [
      {
        ...SPACES[0],
        equipment: [{ id: 'eq-1', label: 'Écran 27"' }],
      },
      {
        ...SPACES[1],
        equipment: [
          { id: 'eq-1', label: 'Écran 27"' },
          { id: 'eq-2', label: 'Visioconférence' },
        ],
      },
    ];
    vi.stubGlobal('fetch', mockSpacesFetch(spacesWithEquipment));
    renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');

    const filters = screen.getByRole('complementary', { name: /filtres/i });
    expect(within(filters).getByText('Écran 27"')).toBeInTheDocument();
    expect(within(filters).getByText('Visioconférence')).toBeInTheDocument();
    expect(within(filters).queryByText(/aucun équipement rattaché/i)).not.toBeInTheDocument();
  });

  it('shows an empty equipment hint when nothing is attached', async () => {
    vi.stubGlobal('fetch', mockSpacesFetch());
    renderWithRouter('/plan', { member: MEMBER });

    await screen.findByText('Poste 01');
    expect(screen.getByText(/aucun équipement rattaché/i)).toBeInTheDocument();
  });

  it('explains when the catalog cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    renderWithRouter('/plan', { member: MEMBER });

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/i);
  });
});

describe('FloorPlanPage book form (acceptance BK-A01)', () => {
  async function openBookForm(user) {
    await screen.findByText('Poste 01');
    await user.click(screen.getByRole('button', { name: /poste 01/i }));
    const detail = screen.getByRole('complementary', { name: /détail de l'espace/i });
    await user.click(within(detail).getByRole('button', { name: /réserver ce poste/i }));
  }

  it('fills French date/time from the native pickers', async () => {
    const fetchMock = mockSpacesFetch();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    fireEvent.change(within(form).getByLabelText('Choisir date'), {
      target: { value: '2027-03-15' },
    });
    fireEvent.change(within(form).getByLabelText("Choisir l'heure début"), {
      target: { value: '10:00' },
    });
    fireEvent.change(within(form).getByLabelText("Choisir l'heure fin"), {
      target: { value: '11:00' },
    });

    expect(within(form).getByRole('textbox', { name: /^date$/i })).toHaveValue('15/03/2027');
    expect(within(form).getByRole('textbox', { name: /^début$/i })).toHaveValue('10:00');
    expect(within(form).getByRole('textbox', { name: /^fin$/i })).toHaveValue('11:00');
  });

  function mockBookFetch(postResult, postStatus = 201) {
    return vi.fn().mockImplementation((url, options) => {
      const path = String(url);
      if (path.includes('/occupancy')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (path.includes('/availability/week')) {
        return Promise.resolve(
          jsonResponse({
            spaceId: 'desk-1',
            weekStart: '2027-03-15',
            weekEnd: '2027-03-20',
            slots: [],
          }),
        );
      }
      if (path.includes('/spaces') && (!options || options.method === 'GET' || !options.method)) {
        return Promise.resolve(jsonResponse(SPACES));
      }
      if (path === '/api/bookings' && options?.method === 'POST') {
        return Promise.resolve(jsonResponse(postResult, postStatus));
      }
      return Promise.resolve(jsonResponse({}));
    });
  }

  it('accepts time values that already include seconds', async () => {
    const fetchMock = mockBookFetch({
      id: 'booking-1',
      spaceId: 'desk-1',
      memberId: MEMBER.id,
      status: 'CONFIRMED',
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    await user.type(within(form).getByRole('textbox', { name: /^date$/i }), '15/03/2027');
    fireEvent.change(within(form).getByRole('textbox', { name: /^début$/i }), {
      target: { value: '10:00:00' },
    });
    fireEvent.change(within(form).getByRole('textbox', { name: /^fin$/i }), {
      target: { value: '11:00:00' },
    });
    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/réservation confirmée/i);
    const bookCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings' && options?.method === 'POST',
    );
    expect(JSON.parse(bookCall[1].body)).toEqual(
      expect.objectContaining({
        startsAt: expect.stringMatching(/T/),
        endsAt: expect.stringMatching(/T/),
        visibility: 'PRIVATE',
      }),
    );
  });

  it('posts a booking and confirms success', async () => {
    const fetchMock = mockBookFetch({
      id: 'booking-1',
      spaceId: 'desk-1',
      memberId: MEMBER.id,
      status: 'CONFIRMED',
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    await user.type(within(form).getByRole('textbox', { name: /^date$/i }), '15/03/2027');
    await user.type(within(form).getByRole('textbox', { name: /^début$/i }), '10:00');
    await user.type(within(form).getByRole('textbox', { name: /^fin$/i }), '11:00');
    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/réservation confirmée/i);

    const bookCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/bookings' && options?.method === 'POST',
    );
    expect(bookCall).toBeTruthy();
    expect(JSON.parse(bookCall[1].body)).toEqual(
      expect.objectContaining({
        spaceId: 'desk-1',
        visibility: 'PRIVATE',
      }),
    );
    expect(bookCall[1].headers.Authorization).toBe('Bearer test-token');
  });

  it('shows a conflict when the slot is already taken', async () => {
    const fetchMock = mockBookFetch(
      {
        code: 'SLOT_ALREADY_BOOKED',
        message: 'Ce créneau est déjà réservé.',
      },
      409,
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await openBookForm(user);

    const form = screen.getByRole('form', { name: /réserver/i });
    await user.type(within(form).getByRole('textbox', { name: /^date$/i }), '15/03/2027');
    await user.type(within(form).getByRole('textbox', { name: /^début$/i }), '10:00');
    await user.type(within(form).getByRole('textbox', { name: /^fin$/i }), '11:00');
    await user.click(within(form).getByRole('button', { name: /confirmer la réservation/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/déjà réservé/i);
  });

  it('selects the space from the search URL', async () => {
    vi.stubGlobal('fetch', mockSpacesFetch());
    renderWithRouter('/plan?espace=room-1', { member: MEMBER });

    const detail = await screen.findByRole('complementary', { name: /détail de l'espace/i });
    expect(await within(detail).findByRole('heading', { name: 'Salle Ada' })).toBeInTheDocument();
  });
});
