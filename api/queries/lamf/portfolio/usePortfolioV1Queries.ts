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
import { PortfolioFetchStatus } from '../../../types/lamf/portfolio-v1.types';

export const PORTFOLIO_V1_QUERY_KEY = 'portfolio-v1';
export const PORTFOLIO_V1_FETCH_STATE_KEY = 'portfolio-v1-fetch-state';

export function useStartPortfolioFetchV1() {
  const queryClient = useQueryClient();
  return useMutation<FetchStepResponseDto, Error, void>({
    mutationFn: () => startPortfolioFetchV1Api(),
    // Prime fetch-state cache immediately so the OTP screen reads it without a separate query.
    onSuccess: (data) => {
      queryClient.setQueryData([PORTFOLIO_V1_FETCH_STATE_KEY], data);
    },
  });
}

export function useSubmitPortfolioOtpV1() {
  const queryClient = useQueryClient();
  return useMutation<FetchStepResponseDto, Error, SubmitOtpV1RequestDto>({
    mutationFn: (body) => submitPortfolioOtpV1Api(body),
    onSuccess: (data) => {
      queryClient.setQueryData([PORTFOLIO_V1_FETCH_STATE_KEY], data);
      // Only invalidate the holdings query on terminal states — not mid-flow OTP steps.
      if (data.status !== PortfolioFetchStatus.AWAITING_OTP) {
        queryClient.invalidateQueries({ queryKey: [PORTFOLIO_V1_QUERY_KEY] });
      }
    },
  });
}

export function usePortfolioV1(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [PORTFOLIO_V1_QUERY_KEY],
    queryFn: ({ signal }) => getPortfolioV1Api({ signal }),
    enabled: options?.enabled ?? true,
    // Holdings are only fresh after an explicit fetch cycle; rely on invalidation for updates.
    staleTime: Infinity,
  });
}
