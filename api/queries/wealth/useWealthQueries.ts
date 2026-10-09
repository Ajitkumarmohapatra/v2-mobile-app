import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { DomainEventName } from '@/analytics/domain-events';
import { logAnalyticsEventOnce } from '@/analytics/once';
import type { CustomAxiosRequestConfig } from '@/api/client';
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
  applyWealthKycStatus,
  cancelInvestmentOrderReads,
  dropMandateLink,
  invalidateInvestmentOrderPaymentReads,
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
  discardInvestmentOrderApi,
  getAllSipsApi,
  getMandateStatusApi,
  getMandateUrlApi,
  getPaymentStatusApi,
  getPaymentUrlApi,
  getSipCancellationReasonsApi,
  getSipDetailsApi,
  rateSipApi,
  triggerSipConsentOtpApi,
  upsertSipApi,
  verifySipConsentOtpApi,
} from '@/api/services/wealth/investment-order.service';
import {
  evaluateAdditionalDetailsApi,
  evaluateKycApi,
  getWealthKycStatusApi,
  initWealthKycApi,
  uploadSignatureApi,
} from '@/api/services/wealth/kyc.service';
import { nomineeApi } from '@/api/services/wealth/nominee.service';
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
  getWithdrawableFoliosApi,
  getWithdrawalPreviewApi,
  placeWithdrawalApi,
  resendWithdrawalOtpApi,
  verifyWithdrawalApi,
} from '@/api/services/wealth/redemption.service';
import {
  getInvestmentOrderTransactionsApi,
  getTransactionDetailApi,
  getTransactionsApi,
} from '@/api/services/wealth/transaction.service';
import type {
  CancelInvestmentOrderPayload,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  NomineeItem,
  PlaceWithdrawalPayload,
  RateInvestmentOrderPayload,
  TriggerSipConsentOtpPayload,
  UploadSignatureBase64Payload,
  UpsertInvestmentOrderPayload,
  VerifySipConsentOtpPayload,
  VerifyWithdrawalPayload,
  WealthKycStatusResponse,
  WealthPreVerificationResponse,
  WealthTransactionListParams,
} from '@/api/types/wealth';
import { WealthOrderStatus } from '@/api/types/wealth';
import { getErrorStatus } from '@/lib/errors';
import { shouldRetryBlockingRead } from '@/lib/http/query-client';
import { logApiError } from '@/lib/observability';
import { resolveKycState } from '@/lib/wealth/kyc-flow';
import {
  classifyMandateLookup,
  type MandateLookupState,
} from '@/lib/wealth/mandate-status';
import { isNomineeSaveOutcomeUnknown } from '@/lib/wealth/nominee';
import { seedInvestmentOrderDetails } from '@/lib/wealth/sip-order-seed';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';
import { reportRetainedSips } from '@/lib/wealth/sip-retention';
import { isWithdrawalAlreadyPlaced } from '@/lib/wealth/withdrawal';
import { hasFiredOnce, markFiredOnce } from '@/store/analytics';
import { useUserStore } from '@/store/user';
import {
  infiniteQueryOptions,
  useInfiniteQuery,
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
  type QueryClient,
  type QueryKey,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';

export {
  applyInvestmentOrder,
  invalidateInvestmentOrderState,
} from '@/api/queries/wealth/wealth-cache';

export { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';

const WEALTH_QUERY_STALE_TIME_MS = 30_000;
const FUNDS_STALE_TIME_MS = 60 * 60 * 1000;

function normalizeStatus(status: string | null | undefined): string {
  return (status ?? '').trim().toLowerCase();
}

function logMandateStatus(
  investmentOrderId: string,
  data: MandateStatusResponse,
): void {
  const status = normalizeStatus(data.status);
  if (!status) return;
  if (status === 'approved' || status === 'success' || status === 'active') {
    logAnalyticsEventOnce(
      DomainEventName.WEALTH_MANDATE_APPROVED,
      `mandate:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
  if (status === 'cancelled' || status === 'canceled') {
    logAnalyticsEventOnce(
      DomainEventName.WEALTH_MANDATE_CANCELLED,
      `mandate:${investmentOrderId}`,
      status,
      { investmentOrderId, status },
    );
  }
}

function logKycStatus(snapshot: WealthKycStatusResponse): void {
  const kycState = resolveKycState(snapshot);
  let eventName: DomainEventName;
  if (kycState === 'complete') {
    eventName = snapshot.kycVerified
      ? DomainEventName.WEALTH_KYC_SUCCESSFUL
      : DomainEventName.WEALTH_KYC_SUBMITTED;
  } else if (kycState === 'failed') {
    eventName = DomainEventName.WEALTH_KYC_REJECTED;
  } else {
    return;
  }
  logAnalyticsEventOnce(eventName, 'wealth-kyc', eventName, {
    is_successful: eventName === DomainEventName.WEALTH_KYC_SUCCESSFUL,
    is_submitted: eventName === DomainEventName.WEALTH_KYC_SUBMITTED,
    is_rejected: kycState === 'failed',
    error_code: snapshot.errorCode ?? undefined,
    reason_code: snapshot.reasonCode ?? undefined,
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

export async function fetchWealthOrders(
  signal?: AbortSignal,
): Promise<InvestmentOrderListResponse> {
  const response = await getAllSipsApi({ signal });
  reportRetainedSips(response.data);
  return response;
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
      return applyFunds(queryClient, data);
    },
    enabled: options?.enabled ?? true,
    staleTime: FUNDS_STALE_TIME_MS,
    gcTime: FUNDS_STALE_TIME_MS,
  });
}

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

async function fetchInvestmentOrder(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<InvestmentOrderDetailsResponse> {
  try {
    return await getSipDetailsApi(investmentOrderId, config);
  } catch (error) {
    const transportFailure = error instanceof ApiError;
    logApiError(error, {
      api: 'wealth/investment-order/:id',
      flow: 'wealth_sip',
      action: transportFailure ? 'read_order' : 'decode_order_response',
      detail:
        !transportFailure && error instanceof Error ? error.message : undefined,
      safePayload: { transport_failure: transportFailure },
    });
    throw error;
  }
}

function logInvestmentOrderPlaced(
  previous: InvestmentOrderDetailsResponse | undefined,
  order: InvestmentOrderDetailsResponse,
): void {
  if (!previous || isLiveSipStatus(previous.status)) return;
  if (!isLiveSipStatus(order.status)) return;
  const investmentOrderId = order.investmentOrderId?.trim();
  if (!investmentOrderId) return;
  logAnalyticsEventOnce(
    DomainEventName.WEALTH_INVESTMENT_ORDER_PLACED,
    `order:${investmentOrderId}`,
    'placed',
    {
      investment_order_id: investmentOrderId,
      order_status: String(order.status),
      previous_status: String(previous.status),
      systematic: order.systematic,
      frequency: order.frequency,
      amount: order.amount,
      fund_id: order.fundId,
      isin: order.isin,
      goal: order.goal,
      value: order.amount,
      currency: 'INR',
    },
  );
}

export async function readInvestmentOrder(
  queryClient: QueryClient,
  investmentOrderId: string,
  signal?: AbortSignal,
): Promise<InvestmentOrderDetailsResponse> {
  const previous = queryClient.getQueryData<InvestmentOrderDetailsResponse>(
    WEALTH_QUERY_KEYS.order(investmentOrderId),
  );
  const order = await fetchInvestmentOrder(investmentOrderId, {
    signal,
    priority: 'interactive',
  });
  const effective = applyInvestmentOrder(queryClient, order);
  logInvestmentOrderPlaced(previous, effective);
  return effective;
}

export function investmentOrderQueryOptions(
  queryClient: QueryClient,
  investmentOrderId: string,
) {
  return {
    queryKey: WEALTH_QUERY_KEYS.order(investmentOrderId),
    queryFn: ({ signal }: { signal?: AbortSignal }) =>
      readInvestmentOrder(queryClient, investmentOrderId, signal),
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
    retry: shouldRetryBlockingRead,
  });
}

export function useInvestmentOrderDetailsMany(
  investmentOrderIds: readonly string[],
): ReadonlyMap<string, InvestmentOrderDetailsResponse> {
  const ids = useMemo(
    () => Array.from(new Set(investmentOrderIds.filter(Boolean))).sort(),
    [investmentOrderIds],
  );

  const combine = useCallback(
    (results: UseQueryResult<InvestmentOrderDetailsResponse>[]) => {
      const byId: Record<string, InvestmentOrderDetailsResponse> = {};
      results.forEach((result, index) => {
        const id = ids[index];
        if (id && result.data) byId[id] = result.data;
      });
      return byId;
    },
    [ids],
  );

  const byId = useQueries({
    queries: ids.map((investmentOrderId) => ({
      queryKey: WEALTH_QUERY_KEYS.order(investmentOrderId),
      queryFn: ({ signal }: { signal?: AbortSignal }) =>
        fetchInvestmentOrder(investmentOrderId, { signal }),
      staleTime: WEALTH_QUERY_STALE_TIME_MS,
      retry: false,
      refetchOnReconnect: false,
    })),
    combine,
  });

  return useMemo(() => new Map(Object.entries(byId)), [byId]);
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

export function kycEvaluationQueryOptions(queryClient: QueryClient) {
  return {
    queryKey: WEALTH_QUERY_KEYS.kycEvaluation,
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const data = await evaluateKycApi({ signal });
      logAnalyticsEventOnce(
        DomainEventName.WEALTH_KYC_EVALUATION_COMPLETED,
        'kyc-evaluation',
        data.kycNeeded,
        { kyc_needed: data.kycNeeded },
      );
      if (data.kycVerified === true) {
        logAnalyticsEventOnce(
          DomainEventName.WEALTH_READINESS_VERIFIED,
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

export function mandateStatusQueryOptions(
  queryClient: QueryClient,
  investmentOrderId: string,
) {
  return {
    queryKey: WEALTH_QUERY_KEYS.mandateStatus(investmentOrderId),
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const data = await getMandateStatusApi(investmentOrderId, {
        signal,
        priority: 'interactive',
      });
      logMandateStatus(investmentOrderId, data);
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

export function usePaymentUrlMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ investmentOrderId }: { investmentOrderId: string }) =>
      getPaymentUrlApi(investmentOrderId),
    onSettled: (_data, _error, { investmentOrderId }) => {
      invalidateInvestmentOrderPaymentReads(queryClient, investmentOrderId);
    },
  });
}

export function usePaymentStatusQuery(
  investmentOrderId: string,
  options?: { enabled?: boolean; refetchInterval?: number | false },
) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.paymentStatus(investmentOrderId),
    queryFn: async ({ signal }) => {
      const data = await getPaymentStatusApi(investmentOrderId, {
        signal,
        priority: 'interactive',
      });
      return applyPaymentStatus(queryClient, investmentOrderId, data);
    },
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    refetchInterval: options?.refetchInterval,
  });
}

const WEALTH_TRANSACTIONS_PAGE_SIZE = 100;
const WEALTH_TRANSACTION_MONTH_PAGE_SIZE = 20;

function transactionPagesQueryOptions(
  queryKey: QueryKey,
  params: Omit<WealthTransactionListParams, 'page'>,
) {
  return infiniteQueryOptions({
    queryKey,
    queryFn: ({ pageParam, signal }) =>
      getTransactionsApi({ ...params, page: pageParam }, { signal }),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.meta.hasMore ? lastPage.meta.page + 1 : undefined,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useTransactionsQuery(options?: { enabled?: boolean }) {
  return useInfiniteQuery({
    ...transactionPagesQueryOptions(WEALTH_QUERY_KEYS.transactions, {
      pageSize: WEALTH_TRANSACTIONS_PAGE_SIZE,
    }),
    enabled: options?.enabled ?? true,
  });
}

export function useTransactionMonthQuery(
  month: string,
  options?: { enabled?: boolean },
) {
  return useInfiniteQuery({
    ...transactionPagesQueryOptions(WEALTH_QUERY_KEYS.transactionMonth(month), {
      pageSize: WEALTH_TRANSACTION_MONTH_PAGE_SIZE,
      month,
    }),
    enabled: options?.enabled ?? true,
  });
}

export function useTransactionDetailQuery(
  transactionId: string | null | undefined,
  options?: { enabled?: boolean },
) {
  const id = transactionId?.trim() ?? '';
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.transactionDetail(id),
    queryFn: ({ signal }) => getTransactionDetailApi(id, { signal }),
    enabled: (options?.enabled ?? true) && !!id,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

interface InvestmentOrderTransactionsQueryOptions {
  enabled?: boolean;
  limit?: number;
}

export function useInvestmentOrderTransactionsQuery(
  investmentOrderId: string | null | undefined,
  options?: InvestmentOrderTransactionsQueryOptions,
) {
  const normalizedInvestmentOrderId = investmentOrderId?.trim() ?? '';
  const limit = options?.limit;

  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.orderTransactions(
      normalizedInvestmentOrderId,
      limit,
    ),
    queryFn: ({ signal }) =>
      getInvestmentOrderTransactionsApi(
        normalizedInvestmentOrderId,
        { limit },
        { signal, priority: 'interactive' },
      ),
    enabled: (options?.enabled ?? true) && Boolean(normalizedInvestmentOrderId),
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useWithdrawableFoliosQuery() {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.withdrawableFolios,
    queryFn: ({ signal }) =>
      getWithdrawableFoliosApi({ signal, priority: 'interactive' }),
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function useWithdrawalPreviewQuery(
  investmentOrderId: string | null,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.withdrawalPreview(investmentOrderId),
    queryFn: ({ signal }) =>
      getWithdrawalPreviewApi(investmentOrderId, { signal }),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
  });
}

export function kycStatusQueryOptions(queryClient: QueryClient) {
  return {
    queryKey: WEALTH_QUERY_KEYS.kycStatus,
    queryFn: async ({ signal }: { signal?: AbortSignal }) => {
      const data = await getWealthKycStatusApi({ signal });
      logKycStatus(data);
      return applyWealthKycStatus(queryClient, data);
    },
    staleTime: 0,
  };
}

export function useWealthKycStatusQuery(options?: {
  enabled?: boolean;
  refetchInterval?: number | false;
}) {
  const queryClient = useQueryClient();
  return useQuery({
    ...kycStatusQueryOptions(queryClient),
    enabled: options?.enabled ?? false,
    refetchInterval: options?.refetchInterval ?? false,
  });
}

export function useUpsertInvestmentOrderMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpsertInvestmentOrderPayload) =>
      upsertSipApi(payload),
    onSuccess: (data, payload) => {
      const userId = useUserStore.getState().user?.id ?? null;
      const eventName = DomainEventName.WEALTH_INVESTMENT_AMOUNT_SELECTED;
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
          ? DomainEventName.WEALTH_INVESTMENT_ORDER_UPDATED
          : DomainEventName.WEALTH_INVESTMENT_ORDER_CREATED,
        {
          is_monthly: data.frequency === 'monthly',
          has_bank: Boolean(data.bankId ?? payload.bankId),
        },
      );
      if (payload.bankId || data.bankId) {
        logAnalyticsEvent(DomainEventName.WEALTH_INVESTMENT_BANK_LINKED, {
          has_bank: true,
        });
      }

      const existingRow = queryClient
        .getQueryData<InvestmentOrderListResponse>(WEALTH_QUERY_KEYS.orders)
        ?.data.find((row) => row.id === data.investmentOrderId);

      seedInvestmentOrderRow(queryClient, {
        id: data.investmentOrderId,
        fundId: data.fundId ?? payload.fundId ?? existingRow?.fundId ?? null,
        isin: existingRow?.isin ?? null,
        status: existingRow?.status ?? WealthOrderStatus.AMOUNT_SELECTED,
        fundName: existingRow?.fundName ?? '',
        sipAmount: data.amount,
        frequency: data.frequency,
        systematic: data.systematic,
        createdAt: existingRow?.createdAt ?? new Date().toISOString(),
        goal: data.goal ?? payload.goal ?? existingRow?.goal ?? null,
        investedAmount: existingRow?.investedAmount ?? null,
        currentValue: existingRow?.currentValue ?? null,
      });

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

export const MANDATE_LINK_TTL_MS = 90_000;

export function useMandateLinkQuery(
  investmentOrderId: string,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.mandateLink(investmentOrderId),
    queryFn: async () => {
      const data = await getMandateUrlApi(investmentOrderId);
      logAnalyticsEvent(DomainEventName.WEALTH_MANDATE_URL_GENERATED, {
        investmentOrderId,
        has_url: Boolean(data.link),
        unopenable: Boolean(data.rawUrl) && !data.link,
      });
      return data;
    },
    enabled: (options?.enabled ?? true) && !!investmentOrderId,
    staleTime: MANDATE_LINK_TTL_MS,
    gcTime: MANDATE_LINK_TTL_MS,
    retry: false,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

export function consumeMandateLink(
  queryClient: ReturnType<typeof useQueryClient>,
  investmentOrderId: string,
): void {
  dropMandateLink(queryClient, investmentOrderId);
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
      logAnalyticsEvent(DomainEventName.WEALTH_SIP_CONSENT_OTP_TRIGGERED, {
        investmentOrderId,
      });
    },
    onError: (_error, { investmentOrderId }) => {
      logAnalyticsEvent(DomainEventName.WEALTH_SIP_CONSENT_OTP_FAILED, {
        investmentOrderId,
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
    onMutate: ({ investmentOrderId }) =>
      cancelInvestmentOrderReads(queryClient, investmentOrderId),
    onSuccess: (_data, { investmentOrderId }) => {
      logAnalyticsEvent(DomainEventName.WEALTH_SIP_CONSENT_OTP_VERIFIED, {
        investmentOrderId,
      });
      invalidateInvestmentOrderState(queryClient, investmentOrderId);
    },
    onError: (_error, { investmentOrderId }) => {
      logAnalyticsEvent(DomainEventName.WEALTH_SIP_CONSENT_OTP_FAILED, {
        investmentOrderId,
        stage: 'verify',
      });
    },
  });
}

export function useSipCancellationReasonsQuery(options?: {
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.sipCancellationReasons,
    queryFn: ({ signal }) => getSipCancellationReasonsApi({ signal }),
    enabled: options?.enabled ?? true,
    staleTime: WEALTH_QUERY_STALE_TIME_MS,
    retry: shouldRetryBlockingRead,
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

export function useRateSipMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      investmentOrderId,
      payload,
    }: {
      investmentOrderId: string;
      payload: RateInvestmentOrderPayload;
    }) => rateSipApi(investmentOrderId, payload),
    onSuccess: (_data, { investmentOrderId, payload }) =>
      queryClient.setQueryData<InvestmentOrderDetailsResponse>(
        WEALTH_QUERY_KEYS.order(investmentOrderId),
        (previous) =>
          previous ? { ...previous, rating: payload.rating } : previous,
      ),
  });
}

export function useInitWealthKycMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: initWealthKycApi,
    onSuccess: (data) => {
      logAnalyticsEvent(
        data.alreadyDone
          ? DomainEventName.WEALTH_KYC_RESUMED
          : DomainEventName.WEALTH_KYC_INITIATED,
        {
          already_done: data.alreadyDone,
          needs_signature: data.nextStep === 'SIGNATURE_UPLOAD',
          needs_digilocker: data.nextStep === 'DIGILOCKER_REDIRECT',
          needs_esign: data.nextStep === 'ESIGN_REDIRECT',
          needs_review: data.nextStep === 'KYC_UNDER_REVIEW',
          error_code: data.errorCode ?? undefined,
          missing_fields_count: data.missingFields.length,
        },
      );
      if (data.nextStep === 'DIGILOCKER_REDIRECT' && data.redirectUrl) {
        logAnalyticsEvent(
          DomainEventName.WEALTH_KYC_DIGILOCKER_REDIRECT_GENERATED,
          {
            already_done: data.alreadyDone,
          },
        );
      }
      if (data.nextStep === 'ESIGN_REDIRECT' && data.redirectUrl) {
        logAnalyticsEvent(DomainEventName.WEALTH_KYC_ESIGN_REDIRECT_GENERATED, {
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
      logAnalyticsEvent(DomainEventName.WEALTH_KYC_SIGNATURE_UPLOADED);
      invalidateWealthKycState(queryClient);
    },
  });
}

export function useNomineesQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: WEALTH_QUERY_KEYS.nominees,
    queryFn: () => nomineeApi.getNominees(),
    enabled: options?.enabled ?? true,
    staleTime: 0,
  });
}

export function useSaveNomineesMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (nominees: NomineeItem[]) => nomineeApi.saveNominees(nominees),
    retry: 0,
    onSuccess: async (savedNominees) => {
      await queryClient.cancelQueries({ queryKey: WEALTH_QUERY_KEYS.nominees });
      queryClient.setQueryData(WEALTH_QUERY_KEYS.nominees, savedNominees);
      void queryClient.invalidateQueries({
        queryKey: WEALTH_QUERY_KEYS.nominees,
      });
      invalidateWealthKycState(queryClient);
    },
    onError: async (cause) => {
      if (isNomineeSaveOutcomeUnknown(cause)) {
        await queryClient.invalidateQueries({
          queryKey: WEALTH_QUERY_KEYS.nominees,
        });
      }
    },
  });
}

export function usePlaceWithdrawalMutation() {
  return useMutation({
    mutationFn: (payload: PlaceWithdrawalPayload) =>
      placeWithdrawalApi(payload),
  });
}

function invalidateRedemptionStateIfAlreadyPlaced(
  queryClient: QueryClient,
  error: unknown,
): void {
  if (isWithdrawalAlreadyPlaced(error)) invalidateRedemptionState(queryClient);
}

export function useResendWithdrawalOtpMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (withdrawalId: string) => resendWithdrawalOtpApi(withdrawalId),
    onError: (error) =>
      invalidateRedemptionStateIfAlreadyPlaced(queryClient, error),
  });
}

export function useVerifyWithdrawalMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: VerifyWithdrawalPayload) =>
      verifyWithdrawalApi(payload),
    onSuccess: (detail, { withdrawalId }) => {
      queryClient.setQueryData(
        WEALTH_QUERY_KEYS.transactionDetail(withdrawalId),
        detail,
      );
      invalidateRedemptionState(queryClient);
    },
    onError: (error) =>
      invalidateRedemptionStateIfAlreadyPlaced(queryClient, error),
  });
}

export function useTriggerWealthPreVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload?: TriggerWealthPreVerificationPayload) => {
      logAnalyticsEvent(DomainEventName.WEALTH_PRE_VERIFICATION_TRIGGERED);
      return triggerWealthPreVerificationApi(payload);
    },
    onSuccess: (data) => {
      logAnalyticsEvent(
        data.panVerified === true
          ? DomainEventName.WEALTH_PRE_VERIFICATION_COMPLETED
          : DomainEventName.WEALTH_PRE_VERIFICATION_FAILED,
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
      logAnalyticsEvent(DomainEventName.WEALTH_PRE_VERIFICATION_FAILED, {
        success: false,
        has_payload: Boolean(payload?.panNumber),
      });
    },
  });
}

export function useDiscardInvestmentOrderMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (investmentOrderId: string) =>
      discardInvestmentOrderApi(investmentOrderId),
    retry: false,
    onMutate: () =>
      queryClient.cancelQueries({ queryKey: WEALTH_QUERY_KEYS.orders }),
    onSuccess: (_discardResponse, investmentOrderId) => {
      queryClient.setQueryData<InvestmentOrderListResponse>(
        WEALTH_QUERY_KEYS.orders,
        (previous) => {
          if (!previous) return previous;
          const remainingOrders = previous.data.filter(
            (order) => order.id !== investmentOrderId,
          );
          return {
            ...previous,
            data: remainingOrders,
            total: Math.max(
              0,
              previous.total - (previous.data.length - remainingOrders.length),
            ),
          };
        },
      );
      void queryClient.invalidateQueries({
        queryKey: WEALTH_QUERY_KEYS.order(investmentOrderId),
        refetchType: 'none',
      });
      invalidateInvestmentOrderState(queryClient);
    },
  });
}
