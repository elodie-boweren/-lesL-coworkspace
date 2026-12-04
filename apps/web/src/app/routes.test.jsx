import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ADMIN, MEMBER, renderWithRouter } from '../test/renderWithRouter.jsx';

describe('routing and access control', () => {
  it('sends a visitor to the log-in page and remembers the requested page', () => {
    const { router } = renderWithRouter('/mes-reservations');

    expect(router.state.location.pathname).toBe('/connexion');
    expect(router.state.location.state.from.pathname).toBe('/mes-reservations');
  });

  it('redirects / to the floor plan for a logged-in member', () => {
    const { router } = renderWithRouter('/', { member: MEMBER });

    expect(router.state.location.pathname).toBe('/plan');
    expect(screen.getByRole('heading', { name: 'Plan des espaces' })).toBeInTheDocument();
  });

  it('keeps a logged-in member away from the log-in page', () => {
    const { router } = renderWithRouter('/connexion', { member: MEMBER });

    expect(router.state.location.pathname).toBe('/plan');
  });

  it('hides Administration from members and blocks /admin', () => {
    const { router } = renderWithRouter('/admin', { member: MEMBER });

    expect(router.state.location.pathname).toBe('/plan');
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument();
  });

  it('lets an admin open the administration page', () => {
    renderWithRouter('/admin', { member: ADMIN });

    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getByRole('link', { name: 'Administration' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Administration' })).toBeInTheDocument();
  });

  it('shows the member initials and logs out', async () => {
    const user = userEvent.setup();
    const { router } = renderWithRouter('/plan', { member: MEMBER });

    await user.click(screen.getByText('CD'));
    await user.click(screen.getByRole('button', { name: 'Se déconnecter' }));

    expect(router.state.location.pathname).toBe('/connexion');
    expect(window.localStorage.getItem('cowork.session')).toBeNull();
  });

  it('renders the not found page on an unknown URL', () => {
    renderWithRouter('/does-not-exist', { member: MEMBER });

    expect(screen.getByRole('heading', { name: /page introuvable/i })).toBeInTheDocument();
  });
});
