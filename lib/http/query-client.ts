import {
  ApiError,
  AuthError,
  NetworkError,
  RateLimitError,
} from '@/api/errors';
import { subscribeConnectivity } from '@/lib/device/network';
import { onlineManager, QueryClient } from '@tanstack/react-query';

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

// React Native has no `navigator.onLine`, so query online state has to come
// from NetInfo. Without this, `refetchOnReconnect` never fires.
onlineManager.setEventListener((setOnline) => subscribeConnectivity(setOnline));

/** App-wide TanStack Query client with sensible mobile defaults. */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30 * 1000,
      gcTime: 5 * 60 * 1000,
      retry: shouldRetry,
      refetchOnWindowFocus: false,
      // Keep firing while offline so requests still fail with our own
      // NetworkError copy instead of being parked as "paused" with a spinner.
      // Online state is used for reconnect refetching, not for gating.
      networkMode: 'always',
    },
    mutations: {
      retry: 0,
      networkMode: 'always',
    },
  },
});
