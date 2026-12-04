import { screen } from '@testing-library/react';
import { jsonResponse, renderWithRouter } from '../test/renderWithRouter.jsx';

describe('VerifyEmailPage', () => {
  it('sends the token from the link once and shows the confirmation', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        message:
          'Adresse e-mail confirmée. Votre compte est en attente de validation par un administrateur.',
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter('/verify-email?token=abc%2B123');

    expect(await screen.findByText(/Adresse e-mail confirmée/)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('/api/auth/verify-email');
    expect(options.method).toBe('POST');
    expect(JSON.parse(options.body)).toEqual({ token: 'abc+123' });
    expect(screen.getByRole('link', { name: 'Aller à la connexion' })).toBeInTheDocument();
  });

  it('explains when the link is invalid or expired', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValue(
          jsonResponse(
            { code: 'INVALID_TOKEN', message: 'Ce lien est invalide ou a expiré.' },
            400,
          ),
        ),
    );

    renderWithRouter('/verify-email?token=old');

    expect(await screen.findByRole('alert')).toHaveTextContent('Ce lien est invalide ou a expiré.');
  });

  it('tells the visitor when the email is already confirmed', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({}, 409)));

    renderWithRouter('/verify-email?token=used');

    expect(await screen.findByRole('alert')).toHaveTextContent('déjà confirmée');
  });

  it('does not call the API when the link has no token', () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    renderWithRouter('/verify-email');

    expect(screen.getByRole('alert')).toHaveTextContent('Ce lien est incomplet');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
