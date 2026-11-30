import { screen } from '@testing-library/react';
import { renderWithRouter } from '../test/renderWithRouter.jsx';

const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

describe('routes', () => {
  it('renders the home page on / and shows the API as online', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ status: 'ok' })));

    renderWithRouter('/');

    expect(screen.getByRole('heading', { name: /bienvenue/i })).toBeInTheDocument();
    expect(await screen.findByText(/en ligne/i)).toBeInTheDocument();
  });

  it('shows the API as offline when the health check fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    renderWithRouter('/');

    expect(await screen.findByText(/hors ligne/i)).toBeInTheDocument();
  });

  it('renders the not found page on an unknown URL', () => {
    vi.stubGlobal('fetch', vi.fn());

    renderWithRouter('/does-not-exist');

    expect(screen.getByRole('heading', { name: /page introuvable/i })).toBeInTheDocument();
  });
});
