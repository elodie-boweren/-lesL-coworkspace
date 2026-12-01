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
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ token: 'jwt-123', member: MEMBER }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    const { router } = renderWithRouter('/mes-reservations');

    await fillAndSubmit(user);

    expect(await screen.findByRole('heading', { name: 'Mes réservations' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/mes-reservations');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/login');
    expect(JSON.parse(options.body)).toEqual({
      email: 'camille@example.com',
      password: 'secret123',
    });
    expect(JSON.parse(window.localStorage.getItem('cowork.session')).token).toBe('jwt-123');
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
