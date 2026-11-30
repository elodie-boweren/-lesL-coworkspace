import { QueryClient } from '@tanstack/react-query';

// Shared TanStack Query client: caches server data (spaces, bookings, ...).
export function createQueryClient(options = {}) {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000, // data considered fresh for 30s
        refetchOnWindowFocus: false,
        retry: 1,
        ...options.queries,
      },
      ...options.defaultOptions,
    },
  });
}

export const queryClient = createQueryClient();
