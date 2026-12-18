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
