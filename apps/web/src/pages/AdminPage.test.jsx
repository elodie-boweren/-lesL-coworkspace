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

const ACTIVE_MEMBERS = [
  {
    id: 'm-active',
    email: 'active@example.com',
    firstName: 'Ada',
    lastName: 'Lovelace',
    role: 'MEMBER',
    accountStatus: 'ACTIVE',
  },
  {
    id: ADMIN.id,
    email: ADMIN.email,
    firstName: ADMIN.firstName,
    lastName: ADMIN.lastName,
    role: 'ADMIN',
    accountStatus: 'ACTIVE',
  },
];

function mockAdminFetches({
  pending = PENDING,
  members = ACTIVE_MEMBERS,
  onMemberAction,
} = {}) {
  return vi.fn().mockImplementation((url, options) => {
    const path = String(url);
    if (path.includes('/approve') && options?.method === 'POST') {
      return Promise.resolve(jsonResponse({ id: 'm-pending', accountStatus: 'ACTIVE' }));
    }
    if (path.includes('/deactivate') && options?.method === 'POST') {
      onMemberAction?.('deactivate', path);
      return Promise.resolve(jsonResponse({ id: 'm-active', accountStatus: 'INACTIVE' }));
    }
    if (path.includes('/reactivate') && options?.method === 'POST') {
      onMemberAction?.('reactivate', path);
      return Promise.resolve(jsonResponse({ id: 'm-active', accountStatus: 'ACTIVE' }));
    }
    if (path.includes('/admin/members') && path.includes('PENDING_APPROVAL')) {
      return Promise.resolve(jsonResponse(pending));
    }
    if (path.includes('/bookings') && path.includes('/admin/members/')) {
      return Promise.resolve(
        jsonResponse([
          {
            id: 'b-upcoming',
            memberId: 'm-active',
            spaceId: 'space-1',
            spaceName: 'Salle Ada',
            startsAt: '2099-01-15T09:00:00.000Z',
            endsAt: '2099-01-15T10:00:00.000Z',
            status: 'CONFIRMED',
            title: null,
          },
          {
            id: 'b-past',
            memberId: 'm-active',
            spaceId: 'space-1',
            spaceName: 'Poste 01',
            startsAt: '2020-01-15T09:00:00.000Z',
            endsAt: '2020-01-15T10:00:00.000Z',
            status: 'CONFIRMED',
            title: null,
          },
        ]),
      );
    }
    if (/\/admin\/members\/[^/?]+\/photo/.test(path) && options?.method === 'DELETE') {
      onMemberAction?.('clear-photo', path);
      return Promise.resolve(
        jsonResponse({
          id: 'm-active',
          email: 'active@example.com',
          firstName: 'Ada',
          lastName: 'Lovelace',
          phone: null,
          role: 'MEMBER',
          accountStatus: 'ACTIVE',
          photoUrl: null,
        }),
      );
    }
    if (/\/admin\/members\/[^/?]+$/.test(path) && options?.method === 'PATCH') {
      const body = JSON.parse(options.body);
      onMemberAction?.('update', path);
      return Promise.resolve(
        jsonResponse({
          id: 'm-active',
          email: 'active@example.com',
          role: 'MEMBER',
          accountStatus: 'ACTIVE',
          photoUrl: '/uploads/members/ada.jpg',
          ...body,
        }),
      );
    }
    if (/\/admin\/members\/[^/?]+$/.test(path)) {
      const id = path.split('/').pop();
      const member = [...pending, ...members].find((item) => item.id === id) ?? members[0];
      return Promise.resolve(
        jsonResponse({
          phone: '0102030405',
          photoUrl: member.id === 'm-active' ? '/uploads/members/ada.jpg' : null,
          ...member,
        }),
      );
    }
    if (path.includes('/admin/members')) {
      return Promise.resolve(jsonResponse(members));
    }
    if (path.includes('/bookings/') && (options?.method === 'PATCH' || options?.method === 'DELETE')) {
      onMemberAction?.(options.method === 'DELETE' ? 'cancel-booking' : 'reschedule-booking', path);
      return Promise.resolve(
        jsonResponse({
          id: 'b-upcoming',
          status: options.method === 'DELETE' ? 'CANCELLED' : 'CONFIRMED',
        }),
      );
    }
    if (path.includes('/spaces')) {
      return Promise.resolve(
        jsonResponse([
          { id: 'space-1', name: 'Salle Ada', spaceType: 'MEETING_ROOM', capacity: 4, isArchived: false, equipment: [] },
        ]),
      );
    }
    if (path.includes('/equipment')) {
      return Promise.resolve(jsonResponse([]));
    }
    if (path.includes('/admin/dashboard')) {
      return Promise.resolve(jsonResponse({ todayBookingsCount: 0, weeklyOccupancyRate: 0 }));
    }
    if (path.includes('/admin/bookings/export')) {
      return Promise.resolve(
        new Response('%PDF-1.4', {
          status: 200,
          headers: {
            'Content-Type': 'application/pdf',
            'Content-Disposition': 'attachment; filename="reservations-2026-12-18.pdf"',
          },
        }),
      );
    }
    return Promise.resolve(jsonResponse({}));
  });
}

describe('AdminPage pending members (acceptance AD-A01)', () => {
  it('lists members waiting for approval', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText('pending@example.com')).toBeInTheDocument();
    const spacesCall = fetchMock.mock.calls.find(([url]) => String(url).includes('/spaces'));
    expect(spacesCall?.[0]).toMatch(/includeArchived=true/);
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    expect(within(membersSection).getByText(/à valider \(1\)/i)).toBeInTheDocument();
    expect(within(membersSection).getByText('pending@example.com')).toBeInTheDocument();
    expect(within(membersSection).getByRole('button', { name: /^valider$/i })).toBeInTheDocument();

    const listCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('status=PENDING_APPROVAL'),
    );
    expect(listCall?.[0]).toMatch(/status=PENDING_APPROVAL/);
    expect(listCall?.[1].headers.Authorization).toBe('Bearer test-token');
  });

  it('approves a pending member from the list', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    await screen.findByText('pending@example.com');
    await user.click(screen.getByRole('button', { name: /^valider$/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/approuvé/i);

    const approveCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).includes('/approve') && options?.method === 'POST',
    );
    expect(approveCall?.[0]).toBe('/api/admin/members/m-pending/approve');
  });

  it('lists active members and can deactivate one after confirmation', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText(/Ada Lovelace/i)).toBeInTheDocument();
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    const adaRow = within(membersSection).getByText(/Ada Lovelace/i).closest('li');
    expect(adaRow).toBeTruthy();
    expect(within(adaRow).getByText(/actif/i)).toBeInTheDocument();

    await user.click(within(adaRow).getByRole('button', { name: /voir Ada Lovelace/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /désactiver le compte/i }));
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringMatching(/annulera toutes ses réservations/i));
    expect(await within(dialog).findByRole('status')).toHaveTextContent(/compte désactivé/i);

    const deactivateCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).includes('/deactivate') && options?.method === 'POST',
    );
    expect(deactivateCall?.[0]).toBe('/api/admin/members/m-active/deactivate');
    confirmSpy.mockRestore();
  });

  it('keeps inactive accounts in a collapsed list at the bottom', async () => {
    const fetchMock = mockAdminFetches({
      members: [
        ...ACTIVE_MEMBERS,
        {
          id: 'm-inactive',
          email: 'inactive@example.com',
          firstName: 'Hugo',
          lastName: 'Roux',
          role: 'MEMBER',
          accountStatus: 'INACTIVE',
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText(/Ada Lovelace/i)).toBeInTheDocument();
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    const inactiveFold = within(membersSection).getByText(/inactifs \(1\)/i).closest('details');
    expect(inactiveFold).not.toHaveAttribute('open');

    await user.click(within(membersSection).getByText(/inactifs \(1\)/i));
    expect(inactiveFold).toHaveAttribute('open');
    expect(within(membersSection).getByText(/Hugo Roux/i)).toBeInTheDocument();
  });

  it('does not deactivate when the admin cancels the confirmation', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText(/Ada Lovelace/i)).toBeInTheDocument();
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    const adaRow = within(membersSection).getByText(/Ada Lovelace/i).closest('li');
    await user.click(within(adaRow).getByRole('button', { name: /voir Ada Lovelace/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /désactiver le compte/i }));

    expect(
      fetchMock.mock.calls.some(
        ([url, options]) => String(url).includes('/deactivate') && options?.method === 'POST',
      ),
    ).toBe(false);
    confirmSpy.mockRestore();
  });

  it('opens a member file with info, photo and bookings', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText(/Ada Lovelace/i)).toBeInTheDocument();
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    await user.click(within(membersSection).getByRole('button', { name: /voir Ada Lovelace/i }));

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByDisplayValue('Ada')).toBeInTheDocument();
    expect(within(dialog).getByDisplayValue('Lovelace')).toBeInTheDocument();
    expect(within(dialog).getByAltText(/photo de Ada Lovelace/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/réservations à venir/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Salle Ada/)).toBeInTheDocument();
    expect(within(dialog).getByText(/réservations passées/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/Poste 01/)).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText(/^prénom$/i));
    await user.type(within(dialog).getByLabelText(/^prénom$/i), 'Augusta');
    await user.click(within(dialog).getByRole('button', { name: /^enregistrer$/i }));
    expect(await within(dialog).findByRole('status')).toHaveTextContent(/informations enregistrées/i);

    const patchCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).includes('/admin/members/m-active') && options?.method === 'PATCH',
    );
    expect(JSON.parse(patchCall[1].body)).toEqual(
      expect.objectContaining({ firstName: 'Augusta', lastName: 'Lovelace' }),
    );

    await user.click(within(dialog).getByRole('button', { name: /supprimer la photo/i }));
    const deleteCall = fetchMock.mock.calls.find(
      ([url, options]) =>
        String(url).includes('/admin/members/m-active/photo') && options?.method === 'DELETE',
    );
    expect(deleteCall).toBeTruthy();
  });

  it('lets the admin reschedule or cancel a member booking', async () => {
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();
    renderWithRouter('/admin', { member: ADMIN });

    expect(await screen.findByText(/Ada Lovelace/i)).toBeInTheDocument();
    const membersSection = screen.getByRole('region', { name: /^membres$/i });
    await user.click(within(membersSection).getByRole('button', { name: /voir Ada Lovelace/i }));

    const dialog = await screen.findByRole('dialog');
    await user.click(await within(dialog).findByRole('button', { name: /^modifier$/i }));

    const editForm = within(dialog).getByRole('form', { name: /modifier la réservation salle ada/i });
    await user.clear(within(editForm).getByLabelText(/^début$/i));
    await user.type(within(editForm).getByLabelText(/^début$/i), '11:00');
    await user.clear(within(editForm).getByLabelText(/^fin$/i));
    await user.type(within(editForm).getByLabelText(/^fin$/i), '12:00');
    await user.click(within(editForm).getByRole('button', { name: /^enregistrer$/i }));

    const patchCall = fetchMock.mock.calls.find(
      ([url, options]) => String(url).includes('/bookings/b-upcoming') && options?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(patchCall[1].body)).toEqual(
      expect.objectContaining({
        spaceId: 'space-1',
      }),
    );
    expect(await within(dialog).findByRole('status')).toHaveTextContent(/réservation mise à jour/i);

    await user.click(within(dialog).getByRole('button', { name: /^annuler$/i }));
    expect(confirmSpy).toHaveBeenCalled();
    const deleteCall = fetchMock.mock.calls.find(
      ([url, options]) =>
        String(url).includes('/bookings/b-upcoming') && options?.method === 'DELETE',
    );
    expect(deleteCall).toBeTruthy();
    confirmSpy.mockRestore();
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
  it('shows today’s bookings and weekly occupancy', async () => {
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
    expect(await within(dashboard).findByText('4')).toBeInTheDocument();
    expect(within(dashboard).getByText(/32[,.]0\s*%/)).toBeInTheDocument();
    expect(within(dashboard).getByText('0')).toBeInTheDocument();
  });
});

describe('AdminPage bookings PDF export (acceptance AD-A04)', () => {
  it('downloads the admin bookings PDF', async () => {
    const user = userEvent.setup();
    const fetchMock = mockAdminFetches();
    vi.stubGlobal('fetch', fetchMock);
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:pdf');
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

    renderWithRouter('/admin', { member: ADMIN });

    await user.click(
      await screen.findByRole('button', { name: /exporter les réservations \(pdf\)/i }),
    );

    const exportCall = fetchMock.mock.calls.find(([url]) =>
      String(url).includes('/admin/bookings/export'),
    );
    expect(exportCall?.[1].headers.Authorization).toBe('Bearer test-token');
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:pdf');
    createObjectURL.mockRestore();
    revokeObjectURL.mockRestore();
    click.mockRestore();
  });
});
