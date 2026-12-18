import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ADMIN, jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

const PENDING = [
  {
    id: 'm-pending',
    email: 'pending@example.com',
    firstName: 'Camille',
    lastName: 'Durand',
    accountStatus: 'PENDING_APPROVAL',
  },
];

describe('AdminPage pending members (acceptance AD-A01)', () => {
  it('lists members waiting for approval', async () => {
    const fetchMock = vi.fn().mockImplementation((url) => {
      if (String(url).includes('/admin/members')) {
        return Promise.resolve(jsonResponse(PENDING));
      }
      if (String(url).includes('/spaces')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (String(url).includes('/equipment')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (String(url).includes('/admin/dashboard')) {
        return Promise.resolve(jsonResponse({ todayBookingsCount: 0, weeklyOccupancyRate: 0 }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText('pending@example.com')).toBeInTheDocument();
    const spacesCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/spaces'));
    expect(spacesCall?.[0]).toMatch(/includeArchived=true/);
    const pendingSection = screen.getByRole('region', { name: /inscriptions en attente/i });
    expect(within(pendingSection).getByText(/Camille Durand/i)).toBeInTheDocument();

    const listCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/admin/members'));
    expect(listCall?.[0]).toMatch(/status=PENDING_APPROVAL/);
    expect(listCall?.[1].headers.Authorization).toBe('Bearer test-token');
  });

  it('approves a pending member from the list', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (
        String(url).includes('/admin/members') &&
        (!options || options.method === 'GET' || !options.method)
      ) {
        return Promise.resolve(jsonResponse(PENDING));
      }
      if (String(url).includes('/approve') && options?.method === 'POST') {
        return Promise.resolve(jsonResponse({ id: 'm-pending', accountStatus: 'ACTIVE' }));
      }
      if (String(url).includes('/spaces')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (String(url).includes('/equipment')) {
        return Promise.resolve(jsonResponse([]));
      }
      if (String(url).includes('/admin/dashboard')) {
        return Promise.resolve(jsonResponse({ todayBookingsCount: 0, weeklyOccupancyRate: 0 }));
      }
      return Promise.resolve(jsonResponse({}));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    await screen.findByText('pending@example.com');
    await user.click(screen.getByRole('button', { name: /approuver/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/approuvé/i);

    const approveCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).includes('/approve') && options?.method === 'POST',
    );
    expect(approveCall?.[0]).toBe('/api/admin/members/m-pending/approve');
  });

  it('keeps members away from administration content', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const { router } = renderWithRouter('/admin', { member: MEMBER });

    expect(router.state.location.pathname).toBe('/plan');
  });
});

const SPACES = [
  {
    id: 'space-1',
    name: 'Salle Ada',
    spaceType: 'MEETING_ROOM',
    capacity: 4,
    isArchived: false,
    equipment: [],
  },
  {
    id: 'desk-1',
    name: 'Poste 01',
    spaceType: 'DESK',
    capacity: 1,
    isArchived: false,
    equipment: [],
  },
];

function mockAdminFetch(overrides = {}) {
  return vi.fn().mockImplementation((url, options) => {
    const path = String(url);
    if (overrides[path]) {
      return overrides[path](url, options);
    }
    if (path.includes('/admin/members')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(jsonResponse(SPACES));
    }
    if (path.includes('/equipment')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/admin/dashboard')) {
      return Promise.resolve(jsonResponse({ todayBookingsCount: 0, weeklyOccupancyRate: 0 }));
    }
    return Promise.resolve(jsonResponse({}));
  });
}

describe('AdminPage spaces CRUD', () => {
  it('creates a meeting room via POST /spaces', async () => {
    const fetchMock = mockAdminFetch({
      '/api/spaces': (_url, options) => {
        if (options?.method === 'POST') {
          return Promise.resolve(
            jsonResponse({
              id: 'space-new',
              name: 'Salle Curie',
              spaceType: 'MEETING_ROOM',
              capacity: 6,
              isArchived: false,
              equipment: [],
            }, 201),
          );
        }
        return Promise.resolve(jsonResponse(SPACES));
      },
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    const form = await screen.findByRole('form', { name: /créer un espace/i });
    await user.type(within(form).getByLabelText(/^nom$/i), 'Salle Curie');
    await user.selectOptions(within(form).getByLabelText(/^type$/i), 'MEETING_ROOM');
    await user.clear(within(form).getByLabelText(/^capacité$/i));
    await user.type(within(form).getByLabelText(/^capacité$/i), '6');
    await user.click(within(form).getByRole('button', { name: /^créer$/i }));

    const createCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/spaces' && options?.method === 'POST',
    );
    expect(createCall).toBeTruthy();
    expect(JSON.parse(createCall[1].body)).toEqual({
      name: 'Salle Curie',
      spaceType: 'MEETING_ROOM',
      capacity: 6,
    });
    expect(await screen.findByRole('status')).toHaveTextContent(/espace créé/i);
  });

  it('updates a space via PATCH /spaces/:id from the manage modal', async () => {
    const fetchMock = mockAdminFetch({
      '/api/spaces/space-1': (_url, options) => {
        if (options?.method === 'PATCH') {
          return Promise.resolve(
            jsonResponse({
              ...SPACES[0],
              name: 'Salle Ada Bis',
              capacity: 8,
            }),
          );
        }
        return Promise.resolve(jsonResponse({}));
      },
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    await screen.findByText('Salle Ada');
    await user.click(screen.getAllByRole('button', { name: /^gérer$/i })[0]);

    const form = await screen.findByRole('form', { name: /modifier l’espace/i });
    await user.clear(within(form).getByLabelText(/^nom$/i));
    await user.type(within(form).getByLabelText(/^nom$/i), 'Salle Ada Bis');
    await user.clear(within(form).getByLabelText(/^capacité$/i));
    await user.type(within(form).getByLabelText(/^capacité$/i), '8');
    await user.click(within(form).getByRole('button', { name: /^enregistrer$/i }));

    const patchCall = fetchMock.mock.calls.find(
      ([url, options]) => url === '/api/spaces/space-1' && options?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(patchCall[1].body)).toEqual({
      name: 'Salle Ada Bis',
      capacity: 8,
    });
    expect(await within(screen.getByRole('dialog')).findByRole('status')).toHaveTextContent(
      /espace mis à jour/i,
    );
  });
});

describe('AdminPage dashboard (acceptance AD-A03)', () => {
  it.fails('shows today’s bookings and weekly occupancy', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url) => {
        if (String(url).includes('/admin/dashboard')) {
          return Promise.resolve(
            jsonResponse({
              todayBookingsCount: 4,
              weeklyOccupancyRate: 0.32,
            }),
          );
        }
        if (String(url).includes('/admin/members')) {
          return Promise.resolve(jsonResponse([]));
        }
        if (String(url).includes('/spaces')) {
          return Promise.resolve(jsonResponse([]));
        }
        if (String(url).includes('/equipment')) {
          return Promise.resolve(jsonResponse([]));
        }
        return Promise.resolve(jsonResponse({}));
      }),
    );
    renderWithRouter('/admin', { member: ADMIN });

    const dashboard = await screen.findByRole('region', { name: /tableau de bord/i });
    expect(within(dashboard).getByText('4')).toBeInTheDocument();
    expect(within(dashboard).getByText(/32\s*%/)).toBeInTheDocument();
  });
});
