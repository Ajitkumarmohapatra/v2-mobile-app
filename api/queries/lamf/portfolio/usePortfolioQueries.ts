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
      queryClient.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY] });
    },
  });
}

export function usePortfolio(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [PORTFOLIO_QUERY_KEY],
    queryFn: ({ signal }) => getPortfolioApi({ signal }),
    enabled: options?.enabled ?? true,
  });
}

export function useLazyPortfolio() {
  return useQuery({
    queryKey: [PORTFOLIO_QUERY_KEY],
    queryFn: ({ signal }) => getPortfolioApi({ signal }),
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
      queryClient.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY] });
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
      queryClient.invalidateQueries({ queryKey: [PORTFOLIO_QUERY_KEY] });
    },
  });
}
