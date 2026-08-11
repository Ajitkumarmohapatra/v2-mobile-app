import {
  getHoldingStatementApi,
  getPostLoanDetailsApi,
  getSoaReportApi,
} from '@/api/services/lamf/post-loan.service';
import { useMutation, useQuery } from '@tanstack/react-query';

export const POST_LOAN_QUERY_KEYS = {
  details: ['post-loan-details'] as const,
};

// --- QUERIES ---

export function useGetPostLoanDetailsQuery() {
  return useQuery({
    queryKey: POST_LOAN_QUERY_KEYS.details,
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
