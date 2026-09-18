import {
  ApiError,
  AuthError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';
import { subscribeConnectivity } from '@/lib/device/network';
import { onlineManager, QueryClient } from '@tanstack/react-query';

const MAX_QUERY_RETRIES = 2;

export function shouldRetry(failureCount: number, error: unknown): boolean {
  if (failureCount >= MAX_QUERY_RETRIES) return false;
  if (error instanceof NetworkError) return false;
  // The server was reached and did not answer in time. Asking again
  // immediately is another 30 s wait on a server that is already slow, and
  // one more request on whatever is slowing it. The screen's own Retry is
  // the user's decision to make.
  if (error instanceof TimeoutError) return false;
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

/**
 * Retry policy for a read whose failure takes a whole screen over.
 *
 * The default policy gives up on a `NetworkError` immediately, which is right
 * for a read that fails alongside its neighbours — the user is offline and one
 * honest error beats three spinners. It is wrong for the single read a screen
 * is built around: a momentary drop while a screen is mounting then reads as a
 * dead end on data the server has. One extra attempt costs nothing when the
 * device really is offline, because the transport short-circuits those locally.
 */
export function shouldRetryBlockingRead(
  failureCount: number,
  error: unknown,
): boolean {
  if (error instanceof NetworkError) return failureCount < 1;
  if (error instanceof TimeoutError) return false;
  return shouldRetry(failureCount, error);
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
      // Connectivity recovery is owned by the screen that is missing data.
      // Refetching every mounted stale query together creates a reconnect herd.
      refetchOnReconnect: false,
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
