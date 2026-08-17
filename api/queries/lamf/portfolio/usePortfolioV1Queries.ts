import { applyPortfolioV1FetchStep } from '@/api/queries/lamf/lamf-cache';
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  getPortfolioV1Api,
  startPortfolioFetchV1Api,
  submitPortfolioOtpV1Api,
} from '../../../services/lamf/portfolio-v1.service';
import type {
  FetchStepResponseDto,
  SubmitOtpV1RequestDto,
} from '../../../types/lamf/portfolio-v1.types';

/** @deprecated Read `LAMF_QUERY_KEYS` instead. */
export const PORTFOLIO_V1_QUERY_KEY = 'portfolio-v1';
/** @deprecated Read `LAMF_QUERY_KEYS` instead. */
export const PORTFOLIO_V1_FETCH_STATE_KEY = 'portfolio-v1-fetch-state';

export function useStartPortfolioFetchV1() {
  const queryClient = useQueryClient();
  return useMutation<FetchStepResponseDto, Error, void>({
    mutationFn: () => startPortfolioFetchV1Api(),
    // Prime the fetch-state cache immediately so the OTP screen reads it
    // without a separate query.
    onSuccess: (data) => {
      applyPortfolioV1FetchStep(queryClient, data);
    },
  });
}

export function useSubmitPortfolioOtpV1() {
  const queryClient = useQueryClient();
  return useMutation<FetchStepResponseDto, Error, SubmitOtpV1RequestDto>({
    mutationFn: (body) => submitPortfolioOtpV1Api(body),
    // The seam publishes the step and, when it is no longer awaiting an OTP,
    // marks the holdings it has just changed stale — a key this screen never
    // reads and so never used to speak for.
    onSuccess: (data) => {
      applyPortfolioV1FetchStep(queryClient, data);
    },
  });
}

export function usePortfolioV1(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: LAMF_QUERY_KEYS.portfolioV1,
    queryFn: ({ signal }) => getPortfolioV1Api({ signal }),
    enabled: options?.enabled ?? true,
    // Holdings are only fresh after an explicit fetch cycle; rely on invalidation for updates.
    staleTime: Infinity,
  });
}
