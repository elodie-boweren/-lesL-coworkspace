import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, renderWithRouter } from '../test/renderWithRouter.jsx';

const VALID = {
  prénom: 'Camille',
  nom: 'Durand',
  email: 'camille@example.com',
  téléphone: '06 12 34 56 78',
  'mot de passe': 'secret123',
  confirmer: 'secret123',
};

async function fillForm(user, overrides = {}) {
  const values = { ...VALID, ...overrides };
  for (const [label, value] of Object.entries(values)) {
    if (value) await user.type(screen.getByLabelText(label), value);
  }
}

describe('RegisterPage', () => {
  it('checks the password confirmation and the phone format', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/inscription');

    await fillForm(user, { téléphone: '12', confirmer: 'different' });
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(screen.getByText('Les mots de passe ne correspondent pas.')).toBeInTheDocument();
    expect(screen.getByText(/Numéro invalide/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('registers the member and explains the next steps', async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({ id: 'm-1' }, 201));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/inscription');

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(await screen.findByRole('status')).toHaveTextContent('camille@example.com');
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/register');
    expect(JSON.parse(options.body)).toEqual({
      firstName: 'Camille',
      lastName: 'Durand',
      email: 'camille@example.com',
      phone: '06 12 34 56 78',
      password: 'secret123',
    });
  });

  it('tells the visitor when the email is already used', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 409)));
    const user = userEvent.setup();
    renderWithRouter('/inscription');

    await fillForm(user);
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Un compte existe déjà avec cet email.',
    );
  });
});
