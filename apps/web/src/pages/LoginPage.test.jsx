import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

async function fillAndSubmit(user, { email = 'camille@example.com', password = 'secret123' } = {}) {
  if (email) await user.type(screen.getByLabelText('email'), email);
  if (password) await user.type(screen.getByLabelText('mot de passe'), password);
  await user.click(screen.getByRole('button', { name: 'Se connecter' }));
}

describe('LoginPage', () => {
  it('validates the fields before calling the API', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await fillAndSubmit(user, { email: 'not-an-email', password: '' });

    expect(screen.getByText("Format d'email invalide.")).toBeInTheDocument();
    expect(screen.getByText('Le mot de passe est obligatoire.')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('logs in, stores the session and goes to the requested page', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ accessToken: 'jwt-123', tokenType: 'Bearer' }))
      .mockResolvedValueOnce(
        jsonResponse({
          memberId: MEMBER.id,
          email: 'camille@example.com',
          role: 'MEMBER',
          firstName: 'Camille',
          lastName: 'Durand',
        }),
      );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const { router } = renderWithRouter('/mes-reservations');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Mes réservations' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/mes-reservations');

    const [loginUrl, loginOptions] = fetchMock.mock.calls[0];
    expect(loginUrl).toBe('/api/auth/login');
    expect(JSON.parse(loginOptions.body)).toEqual({
      email: 'camille@example.com',
      password: 'secret123',
    });
    const [meUrl, meOptions] = fetchMock.mock.calls[1];
    expect(meUrl).toBe('/api/auth/me');
    expect(meOptions.headers.Authorization).toBe('Bearer jwt-123');

    const session = JSON.parse(window.localStorage.getItem('cowork.session'));
    expect(session.token).toBe('jwt-123');
    expect(session.member).toEqual({
      id: MEMBER.id,
      email: 'camille@example.com',
      role: 'MEMBER',
      firstName: 'Camille',
      lastName: 'Durand',
    });
  });

  it('gives access to the administration to an admin', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ accessToken: 'jwt-admin', tokenType: 'Bearer' }))
        .mockResolvedValueOnce(
          jsonResponse({
            memberId: 'a-1',
            email: 'admin@example.com',
            role: 'ADMIN',
            firstName: 'Admin',
            lastName: 'User',
          }),
        ),
    );
    const user = userEvent.setup();
    const { router } = renderWithRouter('/admin');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Administration' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin');
  });

  it('shows the reason sent by the API when the account is not active', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        jsonResponse(
          {
            code: 'ACCOUNT_NOT_ACTIVE',
            message: 'Votre compte est en attente de validation par un administrateur.',
          },
          403,
        ),
      ),
    );
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Votre compte est en attente de validation par un administrateur.',
    );
  });

  it('shows a clear message on wrong credentials', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 401)));
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent('Email ou mot de passe incorrect.');
  });

  it('explains when the account is not active yet', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 403)));
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/pas encore actif/);
  });

  it('handles an unreachable server', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await fillAndSubmit(user);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Impossible de joindre le serveur/);
  });
});
