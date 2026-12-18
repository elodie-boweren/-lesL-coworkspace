import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, renderWithRouter } from '../test/renderWithRouter.jsx';

describe('ResetPasswordPage', () => {
  it('resets the password with the token from the URL', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({ message: 'Mot de passe mis à jour. Vous pouvez vous connecter.' }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/reinitialiser-mot-de-passe?token=reset-token-1');

    expect(await screen.findByRole('heading', { name: /nouveau mot de passe/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText('nouveau mot de passe'), 'new-secret1');
    await user.type(screen.getByLabelText('confirmation'), 'new-secret1');
    await user.click(screen.getByRole('button', { name: /enregistrer/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/mis à jour/i);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/reset-password',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ token: 'reset-token-1', password: 'new-secret1' }),
      }),
    );
    expect(screen.getByRole('link', { name: /aller à la connexion/i })).toHaveAttribute(
      'href',
      '/connexion',
    );
  });

  it('shows an error when the token is missing', async () => {
    renderWithRouter('/reinitialiser-mot-de-passe');
    expect(await screen.findByRole('alert')).toHaveTextContent(/incomplet/i);
  });
});
