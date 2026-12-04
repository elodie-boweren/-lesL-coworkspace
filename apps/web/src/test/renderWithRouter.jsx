import { QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { createQueryClient } from '../app/queryClient.js';
import { routes } from '../app/routes.jsx';
import AuthProvider, { SESSION_STORAGE_KEY } from '../features/identity/AuthProvider.jsx';

export const MEMBER = {
  id: 'm-1',
  email: 'camille@example.com',
  firstName: 'Camille',
  lastName: 'Durand',
  role: 'MEMBER',
};
export const ADMIN = { ...MEMBER, id: 'a-1', email: 'admin@example.com', role: 'ADMIN' };

/**
 * Renders the real app routes at a given URL, without a browser.
 * Pass `member` to start logged in. Each test gets a fresh query client (no cache, no retries).
 */
export function renderWithRouter(initialPath = '/', { member } = {}) {
  if (member) {
    window.localStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({ token: 'test-token', member }),
    );
  }
  const queryClient = createQueryClient({ queries: { retry: false } });
  const router = createMemoryRouter(routes, { initialEntries: [initialPath] });
  return {
    router,
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>,
    ),
  };
}

export const jsonResponse = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
