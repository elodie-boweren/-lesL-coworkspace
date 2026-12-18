import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MEMBER, renderWithRouter } from '../../test/renderWithRouter.jsx';

describe('AuthLayout', () => {
  it('keeps password-reset landing reachable when already signed in', async () => {
    renderWithRouter('/reinitialiser-mot-de-passe?token=abc', { member: MEMBER });

    expect(await screen.findByRole('heading', { name: /nouveau mot de passe/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /plan/i })).not.toBeInTheDocument();
  });

  it('does not auto-enter the app when leaving the reset page for login', async () => {
    const user = userEvent.setup();
    renderWithRouter('/reinitialiser-mot-de-passe?token=abc', { member: MEMBER });

    await screen.findByRole('heading', { name: /nouveau mot de passe/i });
    await user.click(screen.getByRole('link', { name: /retour à la connexion/i }));

    expect(await screen.findByRole('button', { name: /se connecter/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /plan/i })).not.toBeInTheDocument();
  });
});
