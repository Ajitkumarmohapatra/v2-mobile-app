import { kycEvaluationQueryOptions } from '@/api/queries/wealth/useWealthQueries';
import type { QueryClient } from '@tanstack/react-query';

export async function readKycGate(queryClient: QueryClient): Promise<boolean> {
  // The same options the hook uses, so this imperative read caches under the
  // same key *and* publishes through the same seam. React Query keeps whichever
  // `queryFn` started the fetch, so a second definition here would mean the
  // verdict reaches the cache only when the hook happened to trigger it.
  const data = await queryClient.fetchQuery(
    kycEvaluationQueryOptions(queryClient),
  );
  return data.kycNeeded;
}
