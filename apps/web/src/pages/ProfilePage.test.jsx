import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

function meResponse(overrides = {}) {
  return {
    memberId: MEMBER.id,
    email: MEMBER.email,
    role: MEMBER.role,
    accountStatus: 'ACTIVE',
    firstName: MEMBER.firstName,
    lastName: MEMBER.lastName,
    phone: null,
    photoUrl: null,
    ...overrides,
  };
}

describe('ProfilePage', () => {
  it('links from the account menu and saves profile updates', async () => {
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/auth/me' && options?.method === 'PATCH') {
        return Promise.resolve(
          jsonResponse(
            meResponse({
              firstName: 'Camille',
              lastName: 'Martin',
              phone: '06 12 34 56 78',
            }),
          ),
        );
      }
      if (url === '/api/auth/me') {
        return Promise.resolve(jsonResponse(meResponse()));
      }
      return Promise.resolve(jsonResponse([]));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/profil', { member: MEMBER });

    expect(screen.getByRole('link', { name: /mon profil/i })).toHaveAttribute('href', '/profil');
    expect(await screen.findByRole('heading', { name: /mon profil/i })).toBeInTheDocument();

    const form = screen.getByRole('form', { name: /modifier le profil/i });
    expect(within(form).getByLabelText(/^email$/i)).toHaveValue(MEMBER.email);
    // Wait for GET /auth/me to hydrate the form before editing (avoids race with typing).
    await waitFor(() => {
      expect(within(form).getByLabelText(/^nom$/i)).toHaveValue(MEMBER.lastName);
    });

    await user.clear(within(form).getByLabelText(/^nom$/i));
    await user.type(within(form).getByLabelText(/^nom$/i), 'Martin');
    await user.clear(within(form).getByLabelText(/^téléphone$/i));
    await user.type(within(form).getByLabelText(/^téléphone$/i), '06 12 34 56 78');
    await user.click(within(form).getByRole('button', { name: /enregistrer/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/profil enregistré/i);
    const patchCall = fetchMock.mock.calls.find(
      ([requestUrl, options]) => requestUrl === '/api/auth/me' && options?.method === 'PATCH',
    );
    expect(patchCall).toBeTruthy();
    expect(JSON.parse(patchCall[1].body)).toEqual({
      firstName: 'Camille',
      lastName: 'Martin',
      phone: '06 12 34 56 78',
    });
    expect(screen.getByLabelText(/compte de camille martin/i)).toBeInTheDocument();
  });

  it('shows a deactivated banner when the account is inactive', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(jsonResponse(meResponse({ accountStatus: 'INACTIVE' }))),
    );
    renderWithRouter('/profil', {
      member: { ...MEMBER, accountStatus: 'INACTIVE' },
    });

    expect(await screen.findByText(/compte désactivé/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /enregistrer/i })).toBeDisabled();
    expect(screen.getByLabelText(/^prénom$/i)).toBeDisabled();
    expect(screen.getByLabelText(/^nom$/i)).toBeDisabled();
    expect(screen.getByLabelText(/^téléphone$/i)).toBeDisabled();
    expect(screen.getByLabelText(/choisir une photo/i)).toBeDisabled();
  });

  it('uploads a profile photo via POST /auth/me/photo', async () => {
    let photoUrl = null;
    const fetchMock = vi.fn().mockImplementation((url, options) => {
      if (url === '/api/auth/me/photo' && options?.method === 'POST') {
        photoUrl = '/uploads/members/camille.jpg';
        return Promise.resolve(jsonResponse(meResponse({ photoUrl })));
      }
      if (url === '/api/auth/me') {
        return Promise.resolve(jsonResponse(meResponse({ photoUrl })));
      }
      return Promise.resolve(jsonResponse([]));
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/profil', { member: MEMBER });

    expect(await screen.findByRole('heading', { name: /mon profil/i })).toBeInTheDocument();
    const file = new File(['avatar'], 'avatar.jpg', { type: 'image/jpeg' });
    await user.upload(screen.getByLabelText(/choisir une photo/i), file);

    expect(await screen.findByRole('img', { name: /photo de profil/i })).toHaveAttribute(
      'src',
      '/uploads/members/camille.jpg',
    );
    expect(screen.getByText(/photo enregistrée/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/changer la photo/i)).toBeInTheDocument();

    const uploadCall = fetchMock.mock.calls.find(
      ([requestUrl, options]) => requestUrl === '/api/auth/me/photo' && options?.method === 'POST',
    );
    expect(uploadCall).toBeTruthy();
    expect(uploadCall[1].body).toBeInstanceOf(FormData);
  });

  it('shows the current photo and lets the member replace it', async () => {
    let photoUrl = '/uploads/members/camille.jpg';
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url, options) => {
        if (url === '/api/auth/me/photo' && options?.method === 'POST') {
          photoUrl = '/uploads/members/camille-2.jpg';
          return Promise.resolve(jsonResponse(meResponse({ photoUrl })));
        }
        if (url === '/api/auth/me') {
          return Promise.resolve(jsonResponse(meResponse({ photoUrl })));
        }
        return Promise.resolve(jsonResponse([]));
      }),
    );
    const user = userEvent.setup();
    renderWithRouter('/profil', {
      member: { ...MEMBER, photoUrl: '/uploads/members/camille.jpg' },
    });

    expect(await screen.findByRole('img', { name: /photo de profil/i })).toHaveAttribute(
      'src',
      '/uploads/members/camille.jpg',
    );

    const file = new File(['next'], 'next.png', { type: 'image/png' });
    await user.upload(screen.getByLabelText(/changer la photo/i), file);

    expect(await screen.findByRole('img', { name: /photo de profil/i })).toHaveAttribute(
      'src',
      '/uploads/members/camille-2.jpg',
    );
  });
});
