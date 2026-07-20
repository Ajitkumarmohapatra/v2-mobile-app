import {
  ApiError,
  AuthError,
  NetworkError,
  RateLimitError,
} from '@/api/errors';
import { QueryClient } from '@tanstack/react-query';

const MAX_QUERY_RETRIES = 2;

function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (error instanceof NetworkError) return false;
  if (error instanceof AuthError) return false;
  if (error instanceof RateLimitError) return false;
  if (
    error instanceof ApiError &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return false;
  }
  return true;
}

/** App-wide TanStack Query client with sensible mobile defaults. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: shouldRetry,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
