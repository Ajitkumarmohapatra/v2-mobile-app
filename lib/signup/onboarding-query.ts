import type { QueryClient, QueryKey } from '@tanstack/react-query';

function onboardingAbortError(): Error {
  const error = new Error('Onboarding bootstrap request was canceled');
  error.name = 'AbortError';
  return error;
}

/**
 * Keep TanStack as the network/cache deduplication boundary. The coordinator's
 * ownership signal fences its own result before and after the shared query; it
 * never cancels a query that a replacement run or another observer may share.
 */
export async function fetchOnboardingQuery<T>(
  client: QueryClient,
  queryKey: QueryKey,
  ownerSignal: AbortSignal,
  queryFn: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  if (ownerSignal.aborted) throw onboardingAbortError();
  const result = await client.fetchQuery({
    queryKey,
    queryFn: ({ signal }) => queryFn(signal),
    staleTime: 0,
    retry: false,
  });
  if (ownerSignal.aborted) throw onboardingAbortError();
  return result;
}
