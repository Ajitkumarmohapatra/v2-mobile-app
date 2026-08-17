import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import {
  getHoldingStatementApi,
  getPostLoanDetailsApi,
  getSoaReportApi,
} from '@/api/services/lamf/post-loan.service';
import { useMutation, useQuery } from '@tanstack/react-query';

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const POST_LOAN_QUERY_KEYS = {
  details: LAMF_QUERY_KEYS.postLoanDetails,
};

// --- QUERIES ---

export function useGetPostLoanDetailsQuery() {
  return useQuery({
    queryKey: LAMF_QUERY_KEYS.postLoanDetails,
    queryFn: ({ signal }) => getPostLoanDetailsApi({ signal }),
    staleTime: 1000 * 60 * 5,
  });
}

export function useDownloadSoaReportMutation() {
  return useMutation({
    // We use a mutation here even though it's a GET request on the backend
    // to prevent React Query from automatically fetching and burning the 1/min rate limit
    mutationFn: () => getSoaReportApi(),
  });
}

export function useDownloadHoldingStatementMutation() {
  return useMutation({
    mutationFn: () => getHoldingStatementApi(),
  });
}
