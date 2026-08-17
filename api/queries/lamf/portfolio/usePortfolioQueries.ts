import {
  applyLamfPortfolio,
  invalidateLamfPortfolio,
} from '@/api/queries/lamf/lamf-cache';
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getPortfolioApi,
  initPledgeApi,
  initPortfolioFetchApi,
  submitPledgeOtpApi,
  submitPortfolioOtpApi,
  unpledgePreviewApi,
  unpledgeSubmitApi,
} from '../../../services/lamf/portfolio.service';
import type {
  InitPortfolioFetchRequestDto,
  PledgeSubmitOtpRequestDto,
  SubmitOtpRequestDto,
  UnpledgeRequestDto,
} from '../../../types/lamf/portfolio.types';

/** @deprecated Read `LAMF_QUERY_KEYS.portfolio` instead. */
export const PORTFOLIO_QUERY_KEY = 'portfolio';

// ── Fetch hooks ──────────────────────────────────────────────────────────────

export function useInitPortfolioFetch() {
  return useMutation({
    mutationFn: (body?: InitPortfolioFetchRequestDto | void) =>
      initPortfolioFetchApi(body),
  });
}

export function useSubmitPortfolioOtp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitOtpRequestDto) => submitPortfolioOtpApi(body),
    onSuccess: () => {
      invalidateLamfPortfolio(queryClient);
    },
  });
}

/** The one definition of the portfolio read, shared by both hooks below. */
function portfolioQueryOptions(queryClient: ReturnType<typeof useQueryClient>) {
  return {
    queryKey: LAMF_QUERY_KEYS.portfolio,
    queryFn: async ({ signal }: { signal: AbortSignal }) =>
      applyLamfPortfolio(queryClient, await getPortfolioApi({ signal })),
  };
}

export function usePortfolio(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    ...portfolioQueryOptions(queryClient),
    enabled: options?.enabled ?? true,
  });
}

export function useLazyPortfolio() {
  const queryClient = useQueryClient();
  return useQuery({
    ...portfolioQueryOptions(queryClient),
    enabled: false,
  });
}

// ── Pledge hooks ─────────────────────────────────────────────────────────────

export function useInitPledge() {
  return useMutation({
    mutationFn: () => initPledgeApi(),
  });
}

export function useSubmitPledgeOtp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PledgeSubmitOtpRequestDto) => submitPledgeOtpApi(body),
    onSuccess: () => {
      invalidateLamfPortfolio(queryClient);
    },
  });
}

// ── Unpledge hooks ───────────────────────────────────────────────────────────

export function useUnpledgePreviewMutation() {
  return useMutation({
    mutationFn: (body: UnpledgeRequestDto) => unpledgePreviewApi(body),
  });
}

export function useUnpledgeSubmit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: UnpledgeRequestDto) => unpledgeSubmitApi(body),
    onSuccess: () => {
      invalidateLamfPortfolio(queryClient);
    },
  });
}
