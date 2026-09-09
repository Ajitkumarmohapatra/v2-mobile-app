import { kycEvaluationQueryOptions } from '@/api/queries/wealth/useWealthQueries';
import type { QueryClient } from '@tanstack/react-query';

export interface KycGateReadOptions {
  /**
   * Retry policy for this one read. Pass `false` when a person is watching a
   * button spin: a silent third attempt under the spinner is indistinguishable
   * from a hung screen, and the caller owns a bounded recovery instead.
   */
  retry?: boolean | number;
}

export async function readKycGate(
  queryClient: QueryClient,
  options?: KycGateReadOptions,
): Promise<boolean> {
  // The same options the hook uses, so this imperative read caches under the
  // same key *and* publishes through the same seam. React Query keeps whichever
  // `queryFn` started the fetch, so a second definition here would mean the
  // verdict reaches the cache only when the hook happened to trigger it.
  const queryOptions = kycEvaluationQueryOptions(queryClient);
  // Spreading `retry: undefined` would override the client's default with it,
  // so an unset policy has to leave the key off entirely.
  const data = await queryClient.fetchQuery(
    options?.retry === undefined
      ? queryOptions
      : { ...queryOptions, retry: options.retry },
  );
  return data.kycNeeded;
}
