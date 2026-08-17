import {
  applyMfFetchStep,
  applyMfHoldings,
  applyPledges,
  applyPledgeStatus,
  invalidateMfEligibility,
} from '@/api/queries/mf-portfolio/mf-portfolio-cache';
import { MF_PORTFOLIO_QUERY_KEYS } from '@/api/queries/mf-portfolio/mf-portfolio-query-keys';
import {
  getEligibilityDetailApi,
  getEligibilitySummaryApi,
  getServiceabilityApi,
  recomputeEligibilityApi,
} from '@/api/services/mf-portfolio/eligibility.service';
import {
  getHoldingsApi,
  initFetchApi,
  submitFetchOtpApi,
} from '@/api/services/mf-portfolio/holdings.service';
import {
  getPledgeStatusApi,
  initPledgeApi,
  listPledgesApi,
  selectPledgesApi,
  verifyPledgeOtpApi,
} from '@/api/services/mf-portfolio/pledge.service';
import {
  type LenderEnum,
  type SelectPledgesRequestDto,
  type SubmitOtpRequestDto,
  type VerifyPledgeOtpRequestDto,
} from '@/api/types/mf-portfolio';
import { markStaleThenRecoverActive } from '@/lib/query';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export { MF_PORTFOLIO_QUERY_KEYS } from '@/api/queries/mf-portfolio/mf-portfolio-query-keys';

// ── Holdings + Fetch ─────────────────────────────────────────────────────────

export function useHoldingsQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.holdings,
    queryFn: async ({ signal }) =>
      applyMfHoldings(queryClient, await getHoldingsApi({ signal })),
    enabled: options?.enabled ?? true,
  });
}

/**
 * Both fetch mutations return the same `FetchStepResponseDto`, and a terminal
 * one is the only signal that new holdings exist. Publishing it through the
 * seam is what tells the holdings and eligibility reads — neither of which is
 * mounted during the OTP journey.
 */
export function useInitFetchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: initFetchApi,
    onSuccess: (data) => applyMfFetchStep(queryClient, data),
  });
}

export function useSubmitFetchOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitOtpRequestDto) => submitFetchOtpApi(body),
    onSuccess: (data) => applyMfFetchStep(queryClient, data),
  });
}

// ── Pledge ───────────────────────────────────────────────────────────────────

export function usePledgesQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.pledges,
    queryFn: async ({ signal }) =>
      applyPledges(queryClient, await listPledgesApi({ signal })),
    enabled: options?.enabled ?? true,
  });
}

export function usePledgeStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.pledgeStatus,
    queryFn: async ({ signal }) =>
      applyPledgeStatus(queryClient, await getPledgeStatusApi({ signal })),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
  });
}

export function useSelectPledgesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SelectPledgesRequestDto) => selectPledgesApi(body),
    onSuccess: () => {
      // A selection is a request, not a verdict: nothing to publish, only the
      // pledge reads to re-ask.
      markStaleThenRecoverActive(
        queryClient,
        [MF_PORTFOLIO_QUERY_KEYS.pledges, MF_PORTFOLIO_QUERY_KEYS.pledgeStatus],
        {
          context: {
            api: 'portfolio/pledges/select',
            flow: 'mf_portfolio',
            action: 'refresh_pledges',
          },
        },
      );
    },
  });
}

export function useInitPledgeMutation() {
  return useMutation({
    mutationFn: initPledgeApi,
  });
}

export function useVerifyPledgeOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: VerifyPledgeOtpRequestDto) => verifyPledgeOtpApi(body),
    // The response *is* the pledge status the poll would have fetched, so it is
    // published rather than thrown away in favour of re-reading the same rows.
    onSuccess: (data) => applyPledgeStatus(queryClient, data),
  });
}

// ── Eligibility + Serviceability ─────────────────────────────────────────────

export function useEligibilitySummaryQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.eligibilitySummary,
    queryFn: ({ signal }) => getEligibilitySummaryApi({ signal }),
    enabled: options?.enabled ?? true,
  });
}

export function useEligibilityDetailQuery(
  lender?: LenderEnum,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.eligibilityDetail(lender),
    queryFn: ({ signal }) => getEligibilityDetailApi(lender, { signal }),
    enabled: options?.enabled ?? true,
  });
}

export function useRecomputeEligibilityMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lender: LenderEnum) => recomputeEligibilityApi(lender),
    onSuccess: () => {
      invalidateMfEligibility(queryClient);
    },
  });
}

export function useServiceabilityQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.serviceability,
    queryFn: ({ signal }) => getServiceabilityApi({ signal }),
    enabled: options?.enabled ?? true,
  });
}
