import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MEMBER, renderWithRouter } from '../../test/renderWithRouter.jsx';

describe('UserMenu', () => {
  it('shows first and last name in the account panel', async () => {
    const user = userEvent.setup();
    renderWithRouter('/plan', { member: MEMBER });

    await user.click(screen.getByLabelText(/compte de camille durand/i));

    expect(screen.getByText('Camille Durand')).toBeInTheDocument();
    expect(screen.getByText('camille@example.com')).toBeInTheDocument();
  });
});
