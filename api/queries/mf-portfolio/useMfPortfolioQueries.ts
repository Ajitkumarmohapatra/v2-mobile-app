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
  FetchStatus,
  type LenderEnum,
  type SelectPledgesRequestDto,
  type SubmitOtpRequestDto,
  type VerifyPledgeOtpRequestDto,
} from '@/api/types/mf-portfolio';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

export const MF_PORTFOLIO_QUERY_KEYS = {
  root: ['mf-portfolio'] as const,
  holdings: ['mf-portfolio', 'holdings'] as const,
  pledges: ['mf-portfolio', 'pledges'] as const,
  pledgeStatus: ['mf-portfolio', 'pledge-status'] as const,
  eligibilitySummary: ['mf-portfolio', 'eligibility', 'summary'] as const,
  eligibilityDetail: (lender?: LenderEnum) =>
    ['mf-portfolio', 'eligibility', 'detail', lender ?? 'all'] as const,
  serviceability: ['mf-portfolio', 'serviceability'] as const,
};

function invalidatePortfolioRead(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: MF_PORTFOLIO_QUERY_KEYS.holdings });
  queryClient.invalidateQueries({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.eligibilitySummary,
  });
  queryClient.invalidateQueries({
    queryKey: ['mf-portfolio', 'eligibility', 'detail'],
  });
  queryClient.invalidateQueries({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.serviceability,
  });
}

function invalidatePledgeRead(queryClient: QueryClient) {
  queryClient.invalidateQueries({ queryKey: MF_PORTFOLIO_QUERY_KEYS.pledges });
  queryClient.invalidateQueries({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.pledgeStatus,
  });
}

// ── Holdings + Fetch ─────────────────────────────────────────────────────────

export function useHoldingsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.holdings,
    queryFn: ({ signal }) => getHoldingsApi({ signal }),
    enabled: options?.enabled ?? true,
  });
}

export function useInitFetchMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: initFetchApi,
    onSuccess: (data) => {
      if (isTerminalFetchStatus(data.status)) {
        invalidatePortfolioRead(queryClient);
      }
    },
  });
}

export function useSubmitFetchOtpMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SubmitOtpRequestDto) => submitFetchOtpApi(body),
    onSuccess: (data) => {
      if (isTerminalFetchStatus(data.status)) {
        invalidatePortfolioRead(queryClient);
      }
    },
  });
}

function isTerminalFetchStatus(status: FetchStatus): boolean {
  return (
    status === FetchStatus.COMPLETED ||
    status === FetchStatus.PARTIAL ||
    status === FetchStatus.FAILED
  );
}

// ── Pledge ───────────────────────────────────────────────────────────────────

export function usePledgesQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.pledges,
    queryFn: ({ signal }) => listPledgesApi({ signal }),
    enabled: options?.enabled ?? true,
  });
}

export function usePledgeStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  return useQuery({
    queryKey: MF_PORTFOLIO_QUERY_KEYS.pledgeStatus,
    queryFn: ({ signal }) => getPledgeStatusApi({ signal }),
    enabled: options?.enabled ?? true,
    refetchInterval: options?.refetchInterval,
  });
}

export function useSelectPledgesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: SelectPledgesRequestDto) => selectPledgesApi(body),
    onSuccess: () => {
      invalidatePledgeRead(queryClient);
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
    onSuccess: () => {
      invalidatePortfolioRead(queryClient);
      invalidatePledgeRead(queryClient);
    },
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
      invalidatePortfolioRead(queryClient);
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
