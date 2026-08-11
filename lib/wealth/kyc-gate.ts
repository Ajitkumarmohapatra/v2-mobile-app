import {
  WEALTH_QUERY_KEYS,
  fetchKycEvaluation,
} from '@/api/queries/wealth/useWealthQueries';
import type { QueryClient } from '@tanstack/react-query';

export async function readKycGate(queryClient: QueryClient): Promise<boolean> {
  const data = await queryClient.fetchQuery({
    queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
    queryFn: ({ signal }) => fetchKycEvaluation(signal),
    staleTime: 0,
  });
  return data.kycNeeded;
}
