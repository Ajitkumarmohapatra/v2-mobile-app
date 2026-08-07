import {
  WEALTH_QUERY_KEYS,
  fetchKycEvaluation,
} from '@/api/queries/wealth/useWealthQueries';
import type { QueryClient } from '@tanstack/react-query';

export async function readKycGate(queryClient: QueryClient): Promise<boolean> {
  const data = await queryClient.fetchQuery({
    queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
    queryFn: fetchKycEvaluation,
    staleTime: 0,
  });
  return data.kycNeeded;
}
