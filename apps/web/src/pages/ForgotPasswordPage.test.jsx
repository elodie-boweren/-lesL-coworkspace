import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { jsonResponse, renderWithRouter } from '../test/renderWithRouter.jsx';

describe('ForgotPasswordPage', () => {
  it('is reachable from the login page and submits a reset request', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        message:
          'Si un compte existe pour cette adresse, un e-mail de réinitialisation a été envoyé.',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderWithRouter('/connexion');

    await user.click(screen.getByRole('link', { name: /mot de passe oublié/i }));
    expect(await screen.findByRole('heading', { name: /mot de passe oublié/i })).toBeInTheDocument();

    await user.type(screen.getByLabelText('email'), 'camille@example.com');
    await user.click(screen.getByRole('button', { name: /envoyer le lien/i }));

    expect(await screen.findByRole('status')).toHaveTextContent(/réinitialisation/i);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/request-password-reset',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ email: 'camille@example.com' }),
      }),
    );
  });
});
