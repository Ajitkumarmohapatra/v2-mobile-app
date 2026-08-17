import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { logAnalyticsEventOnce } from '@/analytics/once';
import { ApiError } from '@/api/errors';
import {
  applyAdditionalDetailsEvaluation,
  applyFunds,
  applyHoldings,
  applyInvestmentOrder,
  applyKycEvaluation,
  applyMandateStatus,
  applyPaymentStatus,
  applyPortfolioAllocation,
  applyPortfolioSummary,
  applyRedemptionInfo,
  applyWealthKycStatus,
  applyWealthTransactions,
  cancelInvestmentOrderReads,
  invalidateInvestmentOrderState,
  invalidateRedemptionState,
  invalidateWealthKycState,
  seedInvestmentOrderDetail,
  seedInvestmentOrderRow,
} from '@/api/queries/wealth/wealth-cache';
import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import {
  getFundsApi,
  pickFundFromList,
} from '@/api/services/wealth/fund.service';
import {
  cancelSipApi,
  getAllSipsApi,
  getMandateStatusApi,
  getMandateUrlApi,
  getPaymentStatusApi,
  getPaymentUrlApi,
  getSipDetailsApi,
  pauseSipConfirmApi,
  pauseSipInitApi,
  resumeSipApi,
  triggerSipConsentOtpApi,
  upsertSipApi,
  verifySipConsentOtpApi,
} from '@/api/services/wealth/investment-order.service';
import {
  evaluateAdditionalDetailsApi,
  evaluateKycApi,
  getWealthKycStatusApi,
  initWealthKycApi,
  startWealthKycIdentityVerificationApi,
  uploadSignatureApi,
} from '@/api/services/wealth/kyc.service';
import { createNomineesApi } from '@/api/services/wealth/nominee.service';
import {
  getHoldingsApi,
  getPortfolioAllocationApi,
  getPortfolioSummaryApi,
} from '@/api/services/wealth/portfolio.service';
import {
  triggerWealthPreVerificationApi,
  type TriggerWealthPreVerificationPayload,
} from '@/api/services/wealth/pre-verification.service';
import {
  getRedemptionInfoApi,
  triggerRedemptionApi,
  verifyRedemptionConsentOtpApi,
} from '@/api/services/wealth/redemption.service';
import { getTransactionsApi } from '@/api/services/wealth/transaction.service';
import type {
  CancelInvestmentOrderPayload,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  NomineeItem,
  PauseSipConfirmPayload,
  PaymentStatusResponse,
  TriggerRedemptionPayload,
  TriggerSipConsentOtpPayload,
  UploadSignatureBase64Payload,
  UpsertInvestmentOrderPayload,
  VerifyRedemptionConsentOtpPayload,
  VerifySipConsentOtpPayload,
  WealthKycStatusResponse,
  WealthPreVerificationResponse,
} from '@/api/types/wealth';
import { WealthOrderStatus } from '@/api/types/wealth';
import { getErrorStatus } from '@/lib/errors';
import { shouldRetryBlockingRead } from '@/lib/http/query-client';
import { logApiError } from '@/lib/observability';
import {
  classifyMandateLookup,
  type MandateLookupState,
} from '@/lib/wealth/mandate-status';
import { seedInvestmentOrderDetails } from '@/lib/wealth/sip-order-seed';
import { hasFiredOnce, markFiredOnce } from '@/store/analytics';
import { useUserStore } from '@/store/user';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { useMemo } from 'react';

export {
  applyInvestmentOrder,
  invalidateInvestmentOrderState,
} from '@/api/queries/wealth/wealth-cache';
export { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';

const PAYMENT_URL_FETCH_DELAY_MS = 2_000;
const WEALTH_QUERY_STALE_TIME_MS = 30_000;

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      const error = new Error('Request canceled');
      error.name = 'AbortError';
      reject(error);
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    const abort = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', abort);
      const error = new Error('Request canceled');
      error.name = 'AbortError';
      reject(error);
    };
    signal?.addEventListener('abort', abort, { once: true });
  });
}

function normalizeStatus(status: string | null | undefined): string {
  return (status ?? '').trim().toLowerCase();
}

function logMandateStatus(
  investmentOrderId: string,
  data: MandateStatusResponse,
): void {
  const status = normalizeStatus(data.status);
  if (!status) return;
  logAnalyticsEventOnce(
    'WEALTH_MANDATE_STATUS_SYNCED',
    `mandate:${investmentOrderId}`,
    status,
    { investmentOrderId, status },
  );
  if (status === 'approved' || status === 'success' || status === 'active') {
    logAnalyticsEventOnce(
      'WEALTH_MANDATE_APPROVED',
      `mandate:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
  if (status === 'rejected' || status === 'failed' || status === 'failure') {
    logAnalyticsEventOnce(
      'WEALTH_MANDATE_REJECTED',
      `mandate:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
  if (status === 'cancelled' || status === 'canceled') {
    logAnalyticsEventOnce(
      'WEALTH_MANDATE_CANCELLED',
      `mandate:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
}

function logPaymentStatus(
  investmentOrderId: string,
  data: PaymentStatusResponse,
): void {
  const status = normalizeStatus(data.status);
  logAnalyticsEventOnce(
    'WEALTH_PAYMENT_STATUS_CHECKED',
    `payment:${investmentOrderId}`,
    status || 'unknown',
    { investmentOrderId, status: status || 'unknown' },
  );
  if (status === 'initiated' || status === 'pending') {
    logAnalyticsEventOnce(
      'WEALTH_PAYMENT_INITIATED',
      `payment:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
  if (status === 'success' || status === 'successful') {
    logAnalyticsEventOnce(
      'WEALTH_PAYMENT_SUCCESS',
      `payment:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
  if (status === 'failed' || status === 'failure') {
    logAnalyticsEventOnce(
      'WEALTH_PAYMENT_FAILED',
      `payment:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
}

function logKycStatus(data: WealthKycStatusResponse): void {
  const status = normalizeStatus(data.status);
  if (!status) return;
  const event =
    status === 'submitted'
      ? 'WEALTH_KYC_SUBMITTED'
      : status === 'successful'
        ? 'WEALTH_KYC_SUCCESSFUL'
        : status === 'rejected'
          ? 'WEALTH_KYC_REJECTED'
          : status === 'expired'
            ? 'WEALTH_KYC_EXPIRED'
            : null;
  if (!event) return;
  logAnalyticsEventOnce(event, 'wealth-kyc', status, {
    is_submitted: status === 'submitted',
    is_successful: status === 'successful',
    is_rejected: status === 'rejected',
    is_expired: status === 'expired',
  });
}

function getPreVerificationAnalyticsParams(
  data: WealthPreVerificationResponse,
) {
  return {
    success: data.success,
    pan_verified: data.panVerified,
    pan_status: data.pan.status,
    pan_code: data.pan.code,
    has_pan_reason: Boolean(data.pan.reason),
    name_status: data.name.status,
    name_code: data.name.code,
    has_name_reason: Boolean(data.name.reason),
    dob_status: data.dob.status,
    dob_code: data.dob.code,
    has_dob_reason: Boolean(data.dob.reason),
    bank_status: data.bank?.status ?? null,
    bank_code: data.bank?.code ?? null,
    has_bank_reason: Boolean(data.bank?.reason),
    has_error: Boolean(data.error),
  };
}

export function fetchWealthOrders(
  signal?: AbortSignal,
): Promise<InvestmentOrderListResponse> {
  return getAllSipsApi({ signal });
}

export function useWealthOrdersQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.orders,
    queryFn: ({ signal }) => fetchWealthOrders(signal),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useFundsQuery(options?: {
  enabled?: boolean;
  forceSync?: boolean;
}) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [
      ...WEALTH_QUERY_KEYS.funds,
      Boolean(options?.forceSync),
    ] as const,
    queryFn: async ({ signal }) => {
      const data = await getFundsApi(
        { forceSync: options?.forceSync },
        { signal },
      );
      logAnalyticsEventOnce(
        'WEALTH_FUND_DETAILS_FETCHED',
        'wealth-funds',
        Boolean(options?.forceSync),
        { funds_count: data.length, force_sync: Boolean(options?.forceSync) },
      );
      // `forceSync` is a different request, not a different catalogue: a screen
      // that forced a sync and one that did not must not disagree about which
      // funds exist.
      return applyFunds(queryClient, data);
    },
    enabled: options?.enabled ?? true,
  });
}

/** Single fund row derived from `useFundsQuery`; optional `isin` only for explicit deep links. */
export function useWealthFundQuery(
  isinFromRoute?: string | null,
  options?: { enabled?: boolean; forceSync?: boolean },
) {
  const listQuery = useFundsQuery(options);
  const data = useMemo(
    () =>
      listQuery.data
        ? pickFundFromList(listQuery.data, isinFromRoute ?? undefined)
        : undefined,
    [isinFromRoute, listQuery.data],
  );
  return { ...listQuery, data };
}

/**
 * The one fetcher behind `WEALTH_QUERY_KEYS.order(id)`.
 *
 * Shared rather than inlined: several hooks read this key, and react-query runs
 * whichever `queryFn` the observer that triggered the fetch supplied. Two
 * definitions would mean an order read logs its failures only when the fetch
 * happened to start from the screen that carried the logging one.
 */
async function fetchInvestmentOrder(
  investmentOrderId: string,
  signal?: AbortSignal,
): Promise<InvestmentOrderDetailsResponse> {
  try {
    return await getSipDetailsApi(investmentOrderId, { signal });
  } catch (error) {
    /**
     * Which half of the read failed.
     *
     * The transport rejects with an `ApiError`; anything else came out of the
     * normalizer, which means the request succeeded and the body was not the
     * documented shape. The two need opposite fixes and every screen renders
     * them identically, so the distinction has to be recorded here — it cannot
     * be recovered from the error copy.
     */
    const transportFailure = error instanceof ApiError;
    logApiError(error, {
      api: 'wealth/investment-order/:id',
      flow: 'wealth_sip',
      action: transportFailure ? 'read_order' : 'decode_order_response',
      // Ours, not the backend's: `normalizeInvestmentOrderDetailsResponse`
      // names the fields it was handed and nothing they contained.
      detail:
        !transportFailure && error instanceof Error ? error.message : undefined,
      safePayload: { transport_failure: transportFailure },
    });
    throw error;
  }
}

/**
 * The one definition of `WEALTH_QUERY_KEYS.order(id)`.
 *
 * Four callers read this key — the detail hook, the outcome poll, the per-order
 * money read behind Home's cards, and the deep-link return — and React Query
 * runs whichever `queryFn` the observer that *started* the fetch supplied. When
 * each caller wrote its own, only some of them published to the seam, so
 * whether Home learned that an order had gone live depended on which screen
 * happened to trigger the read. Every caller now spreads this.
 */
export function investmentOrderQueryOptions(
  queryClient: QueryClient,
  investmentOrderId: string,
) {
  return {
    queryKey: WEALTH_QUERY_KEYS.order(investmentOrderId),
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const order = await fetchInvestmentOrder(investmentOrderId, signal);
      // Every detail read is also a write, so no caller has to remember to
      // propagate a status it just observed. The seam's return value is what
      // React Query stores — returning `order` here would put a refused write
      // back over the newer record the seam just kept.
      return applyInvestmentOrder(queryClient, order);
    },
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  };
}

export function useInvestmentOrderQuery(
  investmentOrderId: string,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  const queryClient = useQueryClient();
  return useQuery({
    ...investmentOrderQueryOptions(queryClient, investmentOrderId),
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    refetchInterval: options?.refetchInterval,
    // Every SIP screen is built around this one read, so a single dropped
    // request must not end the flow. See `shouldRetryBlockingRead`.
    retry: shouldRetryBlockingRead,
  });
}

export function usePortfolioSummaryQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.portfolioSummary,
    queryFn: async ({ signal }) =>
      applyPortfolioSummary(
        queryClient,
        await getPortfolioSummaryApi({ signal }),
      ),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useHoldingsQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.holdings,
    queryFn: async ({ signal }) =>
      applyHoldings(queryClient, await getHoldingsApi({ signal })),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function usePortfolioAllocationQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.portfolioAllocation,
    queryFn: async ({ signal }) =>
      applyPortfolioAllocation(
        queryClient,
        await getPortfolioAllocationApi(signal),
      ),
    enabled: options?.enabled ?? true,
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * The KYC gate's read, as options rather than a bare fetcher.
 *
 * Two callers read this key imperatively (`lib/wealth/kyc-gate.ts` and the
 * readiness gate) and one reads it as a hook. React Query runs whichever
 * `queryFn` the observer that triggered the fetch supplied, so a key with two
 * definitions publishes to the seam only when the fetch happened to start from
 * the caller that remembered to. Handing every caller the same options object
 * removes the choice.
 */
export function kycEvaluationQueryOptions(queryClient: QueryClient) {
  return {
    queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const data = await evaluateKycApi({ signal });
      logAnalyticsEventOnce(
        'WEALTH_KYC_EVALUATION_COMPLETED',
        'kyc-evaluation',
        data.kycNeeded,
        { kyc_needed: data.kycNeeded },
      );
      if (!data.kycNeeded) {
        logAnalyticsEventOnce(
          'WEALTH_READINESS_VERIFIED',
          'kyc-evaluation',
          'ready',
          { kyc_needed: false },
        );
      }
      return applyKycEvaluation(queryClient, data);
    },
    staleTime: 0,
  };
}

export function useWealthKycEvaluationQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    ...kycEvaluationQueryOptions(queryClient),
    enabled: options?.enabled ?? true,
  });
}

/** Shared for the same reason as {@link kycEvaluationQueryOptions}. */
export function additionalDetailsEvaluationQueryOptions(
  queryClient: QueryClient,
) {
  return {
    queryKey: WEALTH_QUERY_KEYS.additionalDetailsEvaluation,
    queryFn: async ({ signal }: { signal?: AbortSignal }) =>
      applyAdditionalDetailsEvaluation(
        queryClient,
        await evaluateAdditionalDetailsApi({ signal }),
      ),
    staleTime: 0,
  };
}

export function useAdditionalDetailsEvaluationQuery(options?: {
  enabled?: boolean;
}) {
  const queryClient = useQueryClient();
  return useQuery({
    ...additionalDetailsEvaluationQueryOptions(queryClient),
    enabled: options?.enabled ?? true,
  });
}

/**
 * One order's AutoPay status.
 *
 * Shared by the single-order hook and the multi-order `useQueries` below, which
 * key the same cache entry: two `queryFn`s over one key means the write seam
 * runs only when the fetch happens to start from the right screen.
 */
export function mandateStatusQueryOptions(
  queryClient: QueryClient,
  investmentOrderId: string,
) {
  return {
    queryKey: WEALTH_QUERY_KEYS.mandateStatus(investmentOrderId),
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const data = await getMandateStatusApi(investmentOrderId, { signal });
      logMandateStatus(investmentOrderId, data);
      // The bank approving a mandate is what lets core-server move the order
      // on. This poll is the only thing that sees it happen.
      return applyMandateStatus(queryClient, investmentOrderId, data);
    },
  };
}

export function useMandateStatusQuery(
  investmentOrderId: string,
  options?: {
    enabled?: boolean;
    refetchInterval?: number | false;
    retry?: false;
  },
) {
  const queryClient = useQueryClient();
  return useQuery({
    ...mandateStatusQueryOptions(queryClient, investmentOrderId),
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    refetchInterval: options?.refetchInterval,
    refetchOnReconnect: false,
    retry: options?.retry,
  });
}

/**
 * Mandate status for several orders at once, keyed exactly like the single
 * query so both share one cache entry per order.
 *
 * Returns a map of order id → status string (as the bank reports it).
 * Orders whose status has not arrived are simply absent from the map.
 */
export interface MandateStatusLookup {
  status: string | null;
  lookup: MandateLookupState;
}

export function useMandateStatuses(
  investmentOrderIds: readonly string[],
): Record<string, MandateStatusLookup> {
  const queryClient = useQueryClient();
  const ids = useMemo(
    () => Array.from(new Set(investmentOrderIds.filter(Boolean))).sort(),
    [investmentOrderIds],
  );

  const results = useQueries({
    queries: ids.map((investmentOrderId) => ({
      ...mandateStatusQueryOptions(queryClient, investmentOrderId),
      staleTime: WEALTH_QUERY_STALE_TIME_MS,
      refetchOnReconnect: false,
      retry: false,
    })),
  });

  // A joined string, not the results array: `useQueries` returns a new array
  // every render, and a spread dep list would change size as orders load.
  const statusKey = results
    .map(
      (result) =>
        `${result.data?.status ?? ''}~${result.isLoading ? '1' : ''}~${
          result.isError ? (getErrorStatus(result.error) ?? 'error') : ''
        }`,
    )
    .join('|');

  return useMemo(() => {
    const entries = statusKey.split('|');
    const map: Record<string, MandateStatusLookup> = {};
    ids.forEach((id, index) => {
      const [rawStatus, loading, rawError] = (entries[index] ?? '').split('~');
      const status = rawStatus?.trim() || null;
      const parsedError = rawError ? Number(rawError) : undefined;
      map[id] = {
        status,
        lookup: classifyMandateLookup({
          enabled: true,
          loading: loading === '1',
          errorStatus:
            rawError === 'error'
              ? 0
              : Number.isFinite(parsedError)
                ? parsedError
                : undefined,
          status,
        }),
      };
    });
    return map;
  }, [ids, statusKey]);
}

/** One order's own money, as the backend accounts for it. */
export interface InvestmentOrderMoney {
  /** Total put into this order. Null when it has not been debited yet. */
  invested: number | null;
  /** What this order's units are worth now. Null until there are units. */
  current: number | null;
  gainAmount: number | null;
  gainPercent: number | null;
}

/**
 * Per-order invested and market value for several orders at once.
 *
 * The only truthful source for "how much has this SIP put in". The
 * transactions list cannot answer it — `GET /wealth/transactions` is paginated
 * and returns one page, so summing it understates any order older than that
 * page and, for a long-running daily SIP, collapses to roughly one instalment.
 * The holdings list cannot answer it either: a holding is keyed by ISIN, and
 * several orders can feed the same fund, so its figures belong to all of them
 * together and to none of them individually.
 *
 * Keyed exactly like `useInvestmentOrderQuery`, so a card the user taps through
 * to its detail screen finds the read already in cache.
 */
export function useInvestmentOrderMoney(
  investmentOrderIds: readonly string[],
): Record<string, InvestmentOrderMoney> {
  const queryClient = useQueryClient();
  const ids = useMemo(
    () => Array.from(new Set(investmentOrderIds.filter(Boolean))).sort(),
    [investmentOrderIds],
  );

  const results = useQueries({
    queries: ids.map((investmentOrderId) => ({
      ...investmentOrderQueryOptions(queryClient, investmentOrderId),
      // A list of SIPs is not a flow: one order whose read fails leaves its
      // card showing dashes while its neighbours render normally.
      retry: false,
    })),
  });

  // A joined string, not the results array: `useQueries` hands back a new array
  // every render, and a spread dep list would change size as orders arrive.
  const moneyKey = results
    .map((result) => {
      const holdings = result.data?.holdings;
      return holdings
        ? `${holdings.totalInvestedValue}~${holdings.totalMarketValue}~${holdings.gainLossAmount}~${holdings.gainLossPercentage}`
        : '';
    })
    .join('|');

  return useMemo(() => {
    const map: Record<string, InvestmentOrderMoney> = {};
    ids.forEach((id, index) => {
      const entry = moneyKey.split('|')[index] ?? '';
      if (!entry) return;
      const [invested, current, gainAmount, gainPercent] = entry
        .split('~')
        .map(Number);

      // Zero invested is reported as "nothing yet", not as ₹0: the normalizer
      // substitutes a zeroed holdings block when the response omits one, so a
      // zero here cannot be told apart from a missing figure — and a ₹0 next to
      // a live SIP reads as a failed payment.
      const hasInvested = Number.isFinite(invested) && invested > 0;
      map[id] = {
        invested: hasInvested ? invested : null,
        current: hasInvested && Number.isFinite(current) ? current : null,
        gainAmount:
          hasInvested && Number.isFinite(gainAmount) ? gainAmount : null,
        gainPercent:
          hasInvested && Number.isFinite(gainPercent) ? gainPercent : null,
      };
    });
    return map;
  }, [ids, moneyKey]);
}

export function usePaymentUrlQuery(
  investmentOrderId: string,
  options?: {
    enabled?: boolean;
    requestAttempt?: 'initial' | 'user_retry';
  },
) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.paymentUrl(investmentOrderId),
    queryFn: async ({ signal }) => {
      const data = await getPaymentUrlAfterFetchDelay(
        investmentOrderId,
        signal,
      );
      logAnalyticsEventOnce(
        'WEALTH_PAYMENT_URL_GENERATED',
        `payment-url:${investmentOrderId}`,
        options?.requestAttempt ?? 'initial',
        {
          investmentOrderId,
          attempt: options?.requestAttempt ?? 'initial',
          has_checkout_url: Boolean(data.checkoutUrl),
          has_upi_url: Boolean(data.upiUrl),
        },
      );
      return data;
    },
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    staleTime: Infinity,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export async function getPaymentUrlAfterFetchDelay(
  investmentOrderId: string,
  signal?: AbortSignal,
) {
  await wait(PAYMENT_URL_FETCH_DELAY_MS, signal);
  return getPaymentUrlApi(investmentOrderId, { signal });
}

export function usePaymentStatusQuery(
  investmentOrderId: string,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.paymentStatus(investmentOrderId),
    queryFn: async ({ signal }) => {
      const data = await getPaymentStatusApi(investmentOrderId, { signal });
      logPaymentStatus(investmentOrderId, data);
      // A settled payment is what moves the order to `order_placed` and then
      // `order_active` — keys this screen reads through nobody else.
      return applyPaymentStatus(queryClient, investmentOrderId, data);
    },
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    refetchInterval: options?.refetchInterval,
  });
}

export function useTransactionsQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.transactions,
    queryFn: async ({ signal }) =>
      applyWealthTransactions(
        queryClient,
        await getTransactionsApi({ signal }),
      ),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useRedemptionInfoQuery(options?: { enabled?: boolean }) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.redemptionInfo,
    queryFn: async ({ signal }) =>
      applyRedemptionInfo(queryClient, await getRedemptionInfoApi({ signal })),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useWealthKycStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.kycStatus,
    queryFn: async ({ signal }) => {
      const data = await getWealthKycStatusApi({ signal });
      logKycStatus(data);
      // This poll is the only thing that sees KYC reach a verdict, and the
      // readiness gate decides from `kyc/evaluation` — a different key, read by
      // a different screen.
      return applyWealthKycStatus(queryClient, data);
    },
    enabled: options?.enabled ?? false,
    refetchInterval: options?.refetchInterval ?? false,
    staleTime: 0,
  });
}

export function useUpsertInvestmentOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpsertInvestmentOrderPayload) =>
      upsertSipApi(payload),
    onSuccess: (data, payload) => {
      // Upper-funnel acquisition signal: emit at most once per user (see
      // useAnalyticsOnceStore). Falls back to a normal emit if userId is
      // somehow missing rather than silently dropping the event.
      const userId = useUserStore.getState().user?.id ?? null;
      const eventName = 'WEALTH_INVESTMENT_AMOUNT_SELECTED';
      const shouldEmit = !userId || !hasFiredOnce(userId, eventName);
      if (shouldEmit) {
        logAnalyticsEvent(eventName, {
          is_update: Boolean(payload.investmentOrderId),
          is_monthly: (payload.frequency ?? data.frequency) === 'monthly',
          has_amount: Number(payload.amount ?? data.amount) > 0,
        });
        if (userId) markFiredOnce(userId, eventName);
      }
      logAnalyticsEvent(
        payload.investmentOrderId
          ? 'WEALTH_INVESTMENT_ORDER_UPDATED'
          : 'WEALTH_INVESTMENT_ORDER_CREATED',
        {
          is_monthly: data.frequency === 'monthly',
          has_bank: Boolean(data.bankId ?? payload.bankId),
        },
      );
      if (payload.bankId || data.bankId) {
        logAnalyticsEvent('WEALTH_INVESTMENT_BANK_LINKED', {
          has_bank: true,
        });
        logAnalyticsEvent('USER_BANK_ACCOUNT_SELECTED', {
          has_bank: true,
        });
      }
      /**
       * Write the order into the list cache *before* invalidating.
       *
       * Invalidation alone only marks the list stale — it keeps serving the
       * previous data until the refetch lands. The onboarding gate reads that
       * list to answer "has this user been through the amount screen?", so for
       * the moments between creating an order and the refetch arriving it kept
       * answering no, sent the user back to the amount screen, and stranded
       * them there. Seeding first makes the answer true the instant the server
       * confirms it.
       */
      const existingRow = queryClient
        .getQueryData<InvestmentOrderListResponse>(WEALTH_QUERY_KEYS.orders)
        ?.data.find((row) => row.id === data.investmentOrderId);
      // Only what the upsert response actually carries. Everything else is
      // kept from the row already in the list, or left blank until the refetch
      // fills it in — this seed exists to answer "does an order exist?", not to
      // stand in for the server's own record, which is why it goes through
      // `seedInvestmentOrderRow` rather than `applyInvestmentOrder`.
      seedInvestmentOrderRow(queryClient, {
        id: data.investmentOrderId,
        fundId: data.fundId ?? payload.fundId ?? existingRow?.fundId ?? null,
        isin: existingRow?.isin ?? null,
        // core-server creates every order at `amount_selected`; an existing row
        // keeps whatever status it already progressed to.
        status: existingRow?.status ?? WealthOrderStatus.AMOUNT_SELECTED,
        fundName: existingRow?.fundName ?? '',
        sipAmount: data.amount,
        frequency: data.frequency,
        createdAt: existingRow?.createdAt ?? new Date().toISOString(),
        // The upsert echoes the goal back, so the chip is right from the moment
        // the order is created rather than only after a refetch.
        goal: data.goal ?? payload.goal ?? existingRow?.goal ?? null,
      });
      /**
       * And into this order's own cache, for the same reason.
       *
       * Every screen after the amount step reads the order back by ID. Without
       * this they all started cold, one screen after the client had been handed
       * the order it was about to ask for — so a single failed read on the way
       * into bank selection surfaced "Couldn't load this SIP" for an order that
       * had just been created successfully. The invalidation below still pulls
       * the server's own record; this only guarantees there is something true
       * to render until it lands, and something to fall back on if it does not.
       */
      seedInvestmentOrderDetail(
        queryClient,
        (previous, listRow) =>
          seedInvestmentOrderDetails({
            previous,
            response: data,
            payload,
            listRow,
          }),
        data.investmentOrderId,
      );
      invalidateInvestmentOrderState(queryClient, data.investmentOrderId);
    },
  });
}

/**
 * How long a freshly-issued AutoPay link may be reused from cache.
 *
 * Long enough that the screen which *generated* it (the mandate-failure screen
 * auto-generates one on arrival) and the screen which *opens* it share a single
 * request, and short enough that a link left sitting is re-requested rather than
 * opened stale. It is dropped outright the moment a WebView loads it — see
 * {@link consumeMandateLink} — because the bank's token is single-use.
 */
export const MANDATE_LINK_TTL_MS = 90_000;

/**
 * This order's AutoPay authorization link.
 *
 * A query rather than a mutation: the two screens that need a link need the
 * *same* link, and the previous mutation-per-screen shape is what produced two
 * requests and a stored URL that had to be handed between screens. Core-server
 * treats repeat calls as a re-authorisation of the existing mandate, so sharing
 * one in-flight request is safe.
 */
export function useMandateLinkQuery(
  investmentOrderId: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.mandateLink(investmentOrderId),
    queryFn: async ({ signal }) => {
      const data = await getMandateUrlApi(investmentOrderId, { signal });
      logAnalyticsEvent('WEALTH_MANDATE_URL_GENERATED', {
        investmentOrderId,
        has_url: Boolean(data.link),
        // A body that carried something we could not open is a different
        // failure from an empty body, and only this flag separates them.
        unopenable: Boolean(data.rawUrl) && !data.link,
      });
      return data;
    },
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    staleTime: MANDATE_LINK_TTL_MS,
    gcTime: MANDATE_LINK_TTL_MS,
    // The five-failure budgets in this flow count requests; React Query's hidden
    // retries would make them mean something else.
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Drop the cached link. Call it the instant one is opened: the bank's token is
 * single-use, so any later reader of this cache entry would get a dead page.
 */
export function consumeMandateLink(
  queryClient: ReturnType<typeof useQueryClient>,
  investmentOrderId: string,
): void {
  queryClient.removeQueries({
    queryKey: WEALTH_QUERY_KEYS.mandateLink(investmentOrderId),
  });
}

export function useTriggerSipConsentOtpMutation() {
  return useMutation({
    mutationFn: ({
      investmentOrderId,
      payload,
    }: {
      investmentOrderId: string;
      payload: TriggerSipConsentOtpPayload;
    }) => triggerSipConsentOtpApi(investmentOrderId, payload),
    onSuccess: (_data, { investmentOrderId }) => {
      logAnalyticsEvent('WEALTH_SIP_CONSENT_OTP_TRIGGERED', {
        investmentOrderId,
      });
      logAnalyticsEvent('OTP_REQUESTED', {
        flow: 'wealth_sip_consent',
      });
    },
    onError: (_error, { investmentOrderId }) => {
      logAnalyticsEvent('WEALTH_SIP_CONSENT_OTP_FAILED', {
        investmentOrderId,
        stage: 'trigger',
      });
      logAnalyticsEvent('OTP_VERIFICATION_FAILED', {
        flow: 'wealth_sip_consent',
        stage: 'trigger',
      });
    },
  });
}

export function useVerifySipConsentOtpMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      investmentOrderId,
      payload,
    }: {
      investmentOrderId: string;
      payload: VerifySipConsentOtpPayload;
    }) => verifySipConsentOtpApi(investmentOrderId, payload),
    // A read that left before the order moved must not land after it and put
    // the old status back. The status ladder catches most of these; cancelling
    // catches the rest, including the ties it deliberately cannot order.
    onMutate: ({ investmentOrderId }) =>
      cancelInvestmentOrderReads(queryClient, investmentOrderId),
    onSuccess: (_data, { investmentOrderId }) => {
      logAnalyticsEvent('WEALTH_SIP_CONSENT_OTP_VERIFIED', {
        investmentOrderId,
      });
      logAnalyticsEvent('OTP_VERIFIED', {
        flow: 'wealth_sip_consent',
      });
      invalidateInvestmentOrderState(queryClient, investmentOrderId);
    },
    onError: (_error, { investmentOrderId }) => {
      logAnalyticsEvent('WEALTH_SIP_CONSENT_OTP_FAILED', {
        investmentOrderId,
        stage: 'verify',
      });
      logAnalyticsEvent('OTP_VERIFICATION_FAILED', {
        flow: 'wealth_sip_consent',
        stage: 'verify',
      });
    },
  });
}

export function usePauseSipInitiateMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (investmentOrderId: string) =>
      pauseSipInitApi(investmentOrderId),
    onSuccess: (_data, investmentOrderId) => {
      logAnalyticsEvent('WEALTH_SIP_PAUSE_OTP_TRIGGERED', {
        investmentOrderId,
      });
      invalidateInvestmentOrderState(queryClient, investmentOrderId);
    },
  });
}

export function usePauseSipConfirmMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      investmentOrderId,
      payload,
    }: {
      investmentOrderId: string;
      payload: PauseSipConfirmPayload;
    }) => pauseSipConfirmApi(investmentOrderId, payload),
    // `order_active` and `order_paused` are the same rank on purpose — either
    // may follow the other — so the ladder cannot refuse a poll that left
    // before this pause. Cancelling the in-flight read is what closes it.
    onMutate: ({ investmentOrderId }) =>
      cancelInvestmentOrderReads(queryClient, investmentOrderId),
    onSuccess: (_data, { investmentOrderId, payload }) => {
      logAnalyticsEvent('WEALTH_SIP_PAUSE_CONFIRMED', {
        investmentOrderId,
        resume_date: payload.resumeDate,
      });
      logAnalyticsEvent('WEALTH_SIP_RESUME_SCHEDULED', {
        investmentOrderId,
        resume_date: payload.resumeDate,
      });
      invalidateInvestmentOrderState(queryClient, investmentOrderId);
    },
    onError: (_error, { investmentOrderId }) => {
      logAnalyticsEvent('WEALTH_SIP_PAUSE_FAILED', { investmentOrderId });
    },
  });
}

export function useResumeSipMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (investmentOrderId: string) => resumeSipApi(investmentOrderId),
    onMutate: (investmentOrderId) =>
      cancelInvestmentOrderReads(queryClient, investmentOrderId),
    onSuccess: (data, investmentOrderId) => {
      logAnalyticsEvent('WEALTH_SIP_RESUME_EXECUTED', {
        investmentOrderId: data.investmentOrderId,
        resumed_from: data.resumedFromInvestmentOrderId ?? investmentOrderId,
      });
      invalidateInvestmentOrderState(queryClient, [
        investmentOrderId,
        data.investmentOrderId,
      ]);
    },
    onError: (_error, investmentOrderId) => {
      logAnalyticsEvent('WEALTH_SIP_RESUME_FAILED', { investmentOrderId });
    },
  });
}

export function useCancelSipMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      investmentOrderId,
      payload,
    }: {
      investmentOrderId: string;
      payload?: CancelInvestmentOrderPayload;
    }) => cancelSipApi(investmentOrderId, payload),
    onMutate: ({ investmentOrderId }) =>
      cancelInvestmentOrderReads(queryClient, investmentOrderId),
    onSuccess: (_data, { investmentOrderId }) => {
      invalidateInvestmentOrderState(queryClient, investmentOrderId);
    },
  });
}

export function useInitWealthKycMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: initWealthKycApi,
    onSuccess: (data) => {
      logAnalyticsEvent(
        data.alreadyDone ? 'WEALTH_KYC_RESUMED' : 'WEALTH_KYC_INITIATED',
        {
          already_done: data.alreadyDone,
          needs_signature: data.nextStep === 'SIGNATURE_UPLOAD',
          needs_digilocker: data.nextStep === 'DIGILOCKER_REDIRECT',
          needs_esign: data.nextStep === 'ESIGN_REDIRECT',
          missing_fields_count: data.missingFields.length,
        },
      );
      if (data.nextStep === 'DIGILOCKER_REDIRECT' && data.redirectUrl) {
        logAnalyticsEvent('WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED', {
          already_done: data.alreadyDone,
        });
      }
      if (data.nextStep === 'ESIGN_REDIRECT' && data.redirectUrl) {
        logAnalyticsEvent('WEALTH_KYC_ESIGN_REDIRECT_GENERATED', {
          already_done: data.alreadyDone,
        });
      }
      invalidateWealthKycState(queryClient);
    },
  });
}

export function useUploadSignatureMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UploadSignatureBase64Payload) =>
      uploadSignatureApi(payload),
    onSuccess: () => {
      logAnalyticsEvent('WEALTH_KYC_SIGNATURE_UPLOADED');
      invalidateWealthKycState(queryClient);
    },
  });
}

export function useStartWealthKycIdentityVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: startWealthKycIdentityVerificationApi,
    onSuccess: () => {
      invalidateWealthKycState(queryClient);
    },
  });
}

export function useCreateNomineesMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (nominees: NomineeItem[]) => createNomineesApi(nominees),
    onSuccess: () => {
      logAnalyticsEvent('USER_NOMINEE_CREATED');
      invalidateWealthKycState(queryClient);
    },
  });
}

export function useTriggerRedemptionMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TriggerRedemptionPayload) =>
      triggerRedemptionApi(payload),
    onSuccess: () => {
      invalidateRedemptionState(queryClient);
    },
  });
}

export function useVerifyRedemptionConsentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: VerifyRedemptionConsentOtpPayload) =>
      verifyRedemptionConsentOtpApi(payload),
    onSuccess: () => {
      invalidateRedemptionState(queryClient);
    },
  });
}

export function useTriggerWealthPreVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload?: TriggerWealthPreVerificationPayload) => {
      logAnalyticsEvent('WEALTH_PRE_VERIFICATION_TRIGGERED');
      return triggerWealthPreVerificationApi(payload);
    },
    onSuccess: (data) => {
      logAnalyticsEvent(
        data.panVerified === true
          ? 'WEALTH_PRE_VERIFICATION_COMPLETED'
          : 'WEALTH_PRE_VERIFICATION_FAILED',
        getPreVerificationAnalyticsParams(data),
      );
      queryClient.invalidateQueries({
        queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
        // Readiness owns the one fresh fetch immediately after this mutation.
        // Mark other observers stale without starting a duplicate request.
        refetchType: 'none',
      });
    },
    onError: (_error, payload) => {
      logAnalyticsEvent('WEALTH_PRE_VERIFICATION_FAILED', {
        success: false,
        has_payload: Boolean(payload?.panNumber),
      });
    },
  });
}
