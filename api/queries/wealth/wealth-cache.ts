import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import type {
  AdditionalDetailsEvaluationResponse,
  EvaluateKycResponse,
  FundDetailsResponse,
  FundInDepthDetails,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListItem,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  PaymentStatusResponse,
  PortfolioAllocationResponse,
  PortfolioSummaryResponse,
  RedemptionInfoResponse,
  WealthHoldingsResponse,
  WealthKycStatusResponse,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import {
  markStaleThenRecoverActive,
  mergeIntoPaginatedList,
  orderByStatusRank,
  publishRecord,
} from '@/lib/query';
import {
  isMandateApproved,
  isMandateTerminal,
} from '@/lib/wealth/mandate-status';
import { sipOrderStatusRank } from '@/lib/wealth/sip-order-status';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

const RECOVERY_CONTEXT = {
  api: 'wealth/query-refresh',
  flow: 'wealth_sip',
  action: 'refresh_active_query',
};

function moneyKeys(): QueryKey[] {
  return [
    WEALTH_QUERY_KEYS.portfolioSummary,
    WEALTH_QUERY_KEYS.holdings,
    WEALTH_QUERY_KEYS.redemptionInfo,
    WEALTH_QUERY_KEYS.transactions,
  ];
}

const orderIsFresher = orderByStatusRank<InvestmentOrderDetailsResponse>(
  (order) => sipOrderStatusRank(order.status),
);

function orderListRow(
  existing: InvestmentOrderListItem,
  order: InvestmentOrderDetailsResponse,
): InvestmentOrderListItem {
  return {
    ...existing,
    status: order.status || existing.status,
    fundId: order.fundId ?? existing.fundId,
    isin: order.isin ?? existing.isin,
    fundName: order.fundName || existing.fundName,
    sipAmount: order.amount,
    frequency: order.frequency,
    systematic: order.systematic,
    goal: order.goal ?? existing.goal,
    investedAmount: order.investedAmount,
    currentValue: order.currentValue,
  };
}

export function applyInvestmentOrder(
  queryClient: QueryClient,
  order: InvestmentOrderDetailsResponse,
): InvestmentOrderDetailsResponse {
  const investmentOrderId = order.investmentOrderId?.trim();
  if (!investmentOrderId) return order;

  const previous = queryClient.getQueryData<InvestmentOrderDetailsResponse>(
    WEALTH_QUERY_KEYS.order(investmentOrderId),
  );
  const effective = publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.order(investmentOrderId),
    order,
    orderIsFresher,
  );

  if (effective !== order) return effective;

  mergeIntoPaginatedList<InvestmentOrderListItem>(
    queryClient,
    WEALTH_QUERY_KEYS.orders,
    {
      id: investmentOrderId,
      identify: (row) => row.id,
      update: (existing) => orderListRow(existing, order),
      onMissing: 'invalidate',
    },
  );

  if (previous?.status !== order.status && orderMovesMoney(order.status)) {
    markStaleThenRecoverActive(queryClient, moneyKeys(), {
      context: RECOVERY_CONTEXT,
    });
  }

  return effective;
}

function orderMovesMoney(status: string | null | undefined): boolean {
  const value = (status ?? '').trim().toLowerCase();
  return (
    value === 'order_placed' ||
    value === 'order_active' ||
    value === 'order_paused' ||
    value === 'order_failed' ||
    value === 'order_cancelled'
  );
}

export function seedInvestmentOrderRow(
  queryClient: QueryClient,
  row: InvestmentOrderListItem,
): void {
  queryClient.setQueryData<InvestmentOrderListResponse>(
    WEALTH_QUERY_KEYS.orders,
    (previous) => {
      const rows = previous?.data ?? [];
      const exists = rows.some((existing) => existing.id === row.id);
      const next = exists
        ? rows.map((existing) => (existing.id === row.id ? row : existing))
        : [row, ...rows];
      return {
        ...(previous ?? { total: next.length, other: null }),
        data: next,
      };
    },
  );
}

export function seedInvestmentOrderDetail(
  queryClient: QueryClient,
  seed: (
    previous: InvestmentOrderDetailsResponse | undefined,
    listRow: InvestmentOrderListItem | undefined,
  ) => InvestmentOrderDetailsResponse,
  investmentOrderId: string,
): void {
  const id = investmentOrderId?.trim();
  if (!id) return;
  const listRow = queryClient
    .getQueryData<InvestmentOrderListResponse>(WEALTH_QUERY_KEYS.orders)
    ?.data.find((row) => row.id === id);
  queryClient.setQueryData<InvestmentOrderDetailsResponse>(
    WEALTH_QUERY_KEYS.order(id),
    (previous) => seed(previous, listRow),
  );
}

export function dropMandateLink(
  queryClient: QueryClient,
  investmentOrderId: string,
): void {
  const queryKey = WEALTH_QUERY_KEYS.mandateLink(investmentOrderId);
  if (queryClient.isFetching({ queryKey, exact: true }) > 0) return;
  queryClient.removeQueries({ queryKey });
}

export function invalidateInvestmentOrderState(
  queryClient: QueryClient,
  investmentOrderIds?: string | null | readonly (string | null | undefined)[],
): void {
  const ids = Array.from(
    new Set(
      (Array.isArray(investmentOrderIds)
        ? investmentOrderIds
        : [investmentOrderIds]
      )
        .map((id) => id?.trim())
        .filter((id): id is string => Boolean(id)),
    ),
  );

  const commonKeys: QueryKey[] = [
    WEALTH_QUERY_KEYS.orders,
    WEALTH_QUERY_KEYS.portfolioSummary,
    WEALTH_QUERY_KEYS.holdings,
    WEALTH_QUERY_KEYS.redemptionInfo,
  ];
  const readableOrderKeys = ids.flatMap<QueryKey>((investmentOrderId) => [
    WEALTH_QUERY_KEYS.order(investmentOrderId),
    WEALTH_QUERY_KEYS.mandateStatus(investmentOrderId),
    WEALTH_QUERY_KEYS.paymentStatus(investmentOrderId),
  ]);
  markStaleThenRecoverActive(
    queryClient,
    [...commonKeys, ...readableOrderKeys],
    {
      refetchKeys: [...commonKeys, ...readableOrderKeys],
      context: RECOVERY_CONTEXT,
    },
  );

  for (const investmentOrderId of ids) {
    dropMandateLink(queryClient, investmentOrderId);
  }
}

export function cancelInvestmentOrderReads(
  queryClient: QueryClient,
  investmentOrderId: string | null | undefined,
): Promise<void> {
  const id = investmentOrderId?.trim();
  if (!id) return Promise.resolve();
  return queryClient.cancelQueries({
    queryKey: WEALTH_QUERY_KEYS.order(id),
    exact: true,
  });
}

export function invalidateInvestmentOrderPaymentReads(
  queryClient: QueryClient,
  investmentOrderId: string,
): void {
  const id = investmentOrderId?.trim();
  if (!id) return;

  const keys: QueryKey[] = [
    WEALTH_QUERY_KEYS.order(id),
    WEALTH_QUERY_KEYS.paymentStatus(id),
  ];
  markStaleThenRecoverActive(queryClient, keys, {
    refetchKeys: keys,
    context: RECOVERY_CONTEXT,
  });
}

const MANDATE_RANKS: Record<string, number> = {
  CREATED: 0,
  SUBMITTED: 1,
  APPROVED: 2,
  REJECTED: 2,
  CANCELLED: 2,
};

const mandateIsFresher = orderByStatusRank<MandateStatusResponse>((mandate) => {
  const status = mandate.status?.trim().toUpperCase();
  if (!status) return null;
  return MANDATE_RANKS[status] ?? null;
});

export function applyMandateStatus(
  queryClient: QueryClient,
  investmentOrderId: string,
  mandate: MandateStatusResponse,
): MandateStatusResponse {
  const id = investmentOrderId?.trim();
  if (!id) return mandate;

  const previous = queryClient.getQueryData<MandateStatusResponse>(
    WEALTH_QUERY_KEYS.mandateStatus(id),
  );
  const effective = publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.mandateStatus(id),
    mandate,
    mandateIsFresher,
  );
  if (effective !== mandate) return effective;

  const becameTerminal =
    isMandateTerminal(mandate.status) && !isMandateTerminal(previous?.status);
  if (becameTerminal) {
    markStaleThenRecoverActive(
      queryClient,
      [WEALTH_QUERY_KEYS.order(id), WEALTH_QUERY_KEYS.orders],
      { context: RECOVERY_CONTEXT },
    );
  }
  if (
    isMandateApproved(mandate.status) &&
    !isMandateApproved(previous?.status)
  ) {
    dropMandateLink(queryClient, id);
  }

  return effective;
}

const PAYMENT_RANKS: Record<string, number> = {
  created: 0,
  pending: 1,
  initiated: 2,
  approved: 2,
  processing: 2,
  success: 3,
  successful: 3,
  failed: 3,
  failure: 3,
};

const paymentIsFresher = orderByStatusRank<PaymentStatusResponse>((payment) => {
  const status = payment.status?.trim().toLowerCase();
  if (!status) return null;
  return PAYMENT_RANKS[status] ?? null;
});

function isTerminalPaymentStatus(status: string | null | undefined): boolean {
  const value = (status ?? '').trim().toLowerCase();
  return (
    value === 'success' ||
    value === 'successful' ||
    value === 'failed' ||
    value === 'failure'
  );
}

export function applyPaymentStatus(
  queryClient: QueryClient,
  investmentOrderId: string,
  payment: PaymentStatusResponse,
): PaymentStatusResponse {
  const id = investmentOrderId?.trim();
  if (!id) return payment;

  const previous = queryClient.getQueryData<PaymentStatusResponse>(
    WEALTH_QUERY_KEYS.paymentStatus(id),
  );
  const effective = publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.paymentStatus(id),
    payment,
    paymentIsFresher,
  );
  if (effective !== payment) return effective;

  const becameTerminal =
    isTerminalPaymentStatus(payment.status) &&
    !isTerminalPaymentStatus(previous?.status);
  if (becameTerminal) {
    markStaleThenRecoverActive(
      queryClient,
      [WEALTH_QUERY_KEYS.order(id), WEALTH_QUERY_KEYS.orders, ...moneyKeys()],
      { context: RECOVERY_CONTEXT },
    );
  }

  return effective;
}

const KYC_RANKS: Record<string, number> = {
  pending: 0,
  esign_required: 1,
  submitted: 2,
  successful: 3,
  rejected: 3,
  expired: 3,
};

const kycIsFresher = orderByStatusRank<WealthKycStatusResponse>((kyc) => {
  const status = kyc.status?.trim().toLowerCase();
  if (!status) return null;
  return KYC_RANKS[status] ?? null;
});

export function applyWealthKycStatus(
  queryClient: QueryClient,
  kyc: WealthKycStatusResponse,
): WealthKycStatusResponse {
  const previous = queryClient.getQueryData<WealthKycStatusResponse>(
    WEALTH_QUERY_KEYS.kycStatus,
  );
  const effective = publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.kycStatus,
    kyc,
    kycIsFresher,
  );
  if (effective !== kyc) return effective;

  if (previous?.status !== kyc.status) {
    markStaleThenRecoverActive(
      queryClient,
      [
        WEALTH_QUERY_KEYS.kycEvaluation,
        WEALTH_QUERY_KEYS.additionalDetailsEvaluation,
      ],
      { context: RECOVERY_CONTEXT },
    );
  }

  return effective;
}

export function applyKycEvaluation(
  queryClient: QueryClient,
  evaluation: EvaluateKycResponse,
): EvaluateKycResponse {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.kycEvaluation,
    evaluation,
  );
}

export function applyAdditionalDetailsEvaluation(
  queryClient: QueryClient,
  evaluation: AdditionalDetailsEvaluationResponse,
): AdditionalDetailsEvaluationResponse {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.additionalDetailsEvaluation,
    evaluation,
  );
}

export function invalidateWealthKycState(queryClient: QueryClient): void {
  markStaleThenRecoverActive(
    queryClient,
    [
      WEALTH_QUERY_KEYS.kycStatus,
      WEALTH_QUERY_KEYS.kycEvaluation,
      WEALTH_QUERY_KEYS.additionalDetailsEvaluation,
    ],
    { context: { ...RECOVERY_CONTEXT, flow: 'wealth_kyc' } },
  );
}

export function applyPortfolioSummary(
  queryClient: QueryClient,
  summary: PortfolioSummaryResponse,
): PortfolioSummaryResponse {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.portfolioSummary,
    summary,
  );
}

export function applyHoldings(
  queryClient: QueryClient,
  holdings: WealthHoldingsResponse,
): WealthHoldingsResponse {
  return publishRecord(queryClient, WEALTH_QUERY_KEYS.holdings, holdings);
}

export function applyPortfolioAllocation(
  queryClient: QueryClient,
  allocation: PortfolioAllocationResponse,
): PortfolioAllocationResponse {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.portfolioAllocation,
    allocation,
  );
}

export function applyWealthTransactions(
  queryClient: QueryClient,
  transactions: WealthTransactionListResponse,
): WealthTransactionListResponse {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.transactions,
    transactions,
  );
}

export function applyRedemptionInfo(
  queryClient: QueryClient,
  info: RedemptionInfoResponse,
): RedemptionInfoResponse {
  return publishRecord(queryClient, WEALTH_QUERY_KEYS.redemptionInfo, info);
}

export function invalidateRedemptionState(queryClient: QueryClient): void {
  markStaleThenRecoverActive(
    queryClient,
    [...moneyKeys(), WEALTH_QUERY_KEYS.orders],
    { context: { ...RECOVERY_CONTEXT, flow: 'wealth_withdraw' } },
  );
}

export function applyFunds(
  queryClient: QueryClient,
  funds: FundDetailsResponse[],
): FundDetailsResponse[] {
  for (const forceSync of [false, true]) {
    const key = [...WEALTH_QUERY_KEYS.funds, forceSync] as const;
    if (queryClient.getQueryData<FundDetailsResponse[]>(key) === undefined) {
      continue;
    }
    queryClient.setQueryData<FundDetailsResponse[]>(key, funds);
  }
  return funds;
}

export function applyFundInDepth(
  queryClient: QueryClient,
  isin: string,
  details: FundInDepthDetails,
): FundInDepthDetails {
  return publishRecord(
    queryClient,
    WEALTH_QUERY_KEYS.fundDetails(isin),
    details,
  );
}
