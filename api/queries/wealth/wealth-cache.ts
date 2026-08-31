/**
 * The write seam for every `/api/v1/wealth` entity.
 *
 * One `apply*` per entity, and every producer of that entity — a query's own
 * `queryFn`, a mutation's `onSuccess`, a poll, a deep-link return — goes
 * through it. Nothing outside this module writes a wealth key.
 *
 * The rule that motivates it: **a reader that observes a transition has to
 * publish it.** The SIP outcome poll watched an order move to `order_placed`
 * through `WEALTH_QUERY_KEYS.order(id)` and never told the list Home renders,
 * so a live SIP kept showing "Activating". Invalidating at mutation time could
 * not have fixed that — the state the screens care about arrives seconds later,
 * through a different key, from a reader that was not the mutation.
 *
 * @see lib/query/entity-cache.ts for the ordering rules these writes obey.
 */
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
import {
  isCancelledSipStatus,
  sipOrderStatusRank,
} from '@/lib/wealth/sip-order-status';
import type { QueryClient, QueryKey } from '@tanstack/react-query';

const RECOVERY_CONTEXT = {
  api: 'wealth/query-refresh',
  flow: 'wealth_sip',
  action: 'refresh_active_query',
};

/** Reads whose figures move whenever an order's money does. */
function moneyKeys(): QueryKey[] {
  return [
    WEALTH_QUERY_KEYS.portfolioSummary,
    WEALTH_QUERY_KEYS.holdings,
    WEALTH_QUERY_KEYS.redemptionInfo,
    WEALTH_QUERY_KEYS.transactions,
  ];
}

// ── Investment order ─────────────────────────────────────────────────────────

/**
 * An order is never moved backwards along its own lifecycle.
 *
 * The detail response carries no `updatedAt`, so its status ladder is the only
 * server-issued measure of which of two responses is later — see
 * {@link sipOrderStatusRank}. Never a client-side generation counter: that
 * records which call the *client* started last, which is a different question
 * and the one the owner/revision guards were built to answer.
 */
const orderIsFresher = orderByStatusRank<InvestmentOrderDetailsResponse>(
  (order) => sipOrderStatusRank(order.status),
);

/**
 * Project a detail response onto the columns the list endpoint returns.
 *
 * A projection may only overwrite a column its source actually carries.
 * `GET /wealth/investment-order/:id` publishes no `isin` at all — the list is
 * the only response that pairs an order with one — so assigning it straight
 * across erased the ISIN from the row every time a SIP was opened, and the
 * detail screen, which resolves the fund through exactly that row, then called
 * a perfectly live fund "no longer offered". The same holds for every field the
 * detail can omit: keep what the list already knew.
 */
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
  };
}

/**
 * Publish one investment order everywhere it is read.
 *
 * Reaches the detail key, the list row Home renders, and — once the order has
 * settled into a state that moves money — the portfolio totals derived from it.
 *
 * @returns the order now in cache. A caller inside a `queryFn` must return
 * *this*, not its own response: React Query writes whatever the `queryFn`
 * resolves with, so returning a refused response would put it back.
 */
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
  // A refused write has nothing to propagate: the cache already holds a state
  // at least as late as this one, and everything below was published with it.
  if (effective !== order) return effective;

  mergeIntoPaginatedList<InvestmentOrderListItem>(
    queryClient,
    WEALTH_QUERY_KEYS.orders,
    {
      id: investmentOrderId,
      identify: (row) => row.id,
      // Core-server filters `order_cancelled` out of the list endpoint, so
      // keeping the row would show a SIP the server no longer reports.
      update: (existing) =>
        isCancelledSipStatus(order.status)
          ? null
          : orderListRow(existing, order),
      // No `insert`: the detail carries no `createdAt`, and that is the column
      // the list sorts on. A synthesised row would have to invent it.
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

/** Statuses at which an order starts, stops or changes what it is worth. */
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

/**
 * Seed the list and detail keys from an upsert response.
 *
 * Separate from {@link applyInvestmentOrder} because an upsert response is not
 * a full order — it echoes the fields the client just sent and nothing else, so
 * it can create a row but must never be treated as the server's own record of
 * one. The refetch that follows replaces it.
 */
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
      return { ...(previous ?? { total: next.length }), data: next };
    },
  );
}

/**
 * Seed this order's own detail key from an upsert response.
 *
 * Every screen after the amount step reads the order back by ID. Without this
 * they all started cold, one screen after the client had been handed the order
 * they were about to ask for — so a single failed read on the way into bank
 * selection surfaced "Couldn't load this SIP" for an order that had just been
 * created successfully.
 *
 * Not {@link applyInvestmentOrder} for the same reason as
 * {@link seedInvestmentOrderRow}: what comes back from an upsert is the fields
 * the client sent, not the server's record of the order. It guarantees there is
 * something true to render until the real read lands, and something to fall
 * back on if it does not.
 */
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

/**
 * Mark everything an order touches stale, for the mutations whose response is
 * not the order itself (consent OTP, cancel).
 *
 * Kept as a *supplement* to the seam, never a substitute: invalidation only
 * says "ask again", and the state these mutations are waiting for usually
 * arrives later, on a poll. The poll publishes it through
 * {@link applyInvestmentOrder}.
 */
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
    // Removed, not invalidated: an authorization link belongs to one mandate
    // attempt and is single-use, so it is never re-read — only re-requested.
    queryClient.removeQueries({
      queryKey: WEALTH_QUERY_KEYS.mandateLink(investmentOrderId),
    });
  }
}

/**
 * Stop any in-flight read of an order before a mutation writes it.
 *
 * The live statuses all share a rank, so the ladder cannot tell a poll response
 * that left before a mutation from one that left after it. Cancelling the read
 * is what closes that window; the ordering handles everything else.
 */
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

// ── Mandate status ───────────────────────────────────────────────────────────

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

/**
 * Publish one order's AutoPay status.
 *
 * The bank approving a mandate is what lets core-server move the *order* on,
 * and that happens without the client asking, so a terminal mandate makes the
 * order read stale. This is the second half of the same fault as the SIP list:
 * the mandate poll is a reader of one key and a witness to a change in another.
 */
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
    // The link that produced this approval is spent — the bank's token is
    // single-use, so any later reader of it would open a dead page.
    queryClient.removeQueries({ queryKey: WEALTH_QUERY_KEYS.mandateLink(id) });
  }

  return effective;
}

// ── Payment status ───────────────────────────────────────────────────────────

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

/**
 * Publish the latest payment attempt's status for one order.
 *
 * Unlike an investment order, payment attempts can legitimately move from a
 * terminal status to a new CREATED/PENDING attempt. The response carries no
 * payment id or timestamp, so initiation clears this key before a new attempt.
 * Inside that attempt, the rank still rejects a late response that would move
 * the same payment backwards. INITIATED and APPROVED deliberately tie because
 * FP has not confirmed their relative ordering.
 */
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

// ── KYC ──────────────────────────────────────────────────────────────────────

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

/**
 * Publish the wealth KYC status.
 *
 * `kyc/evaluation` answers "does this user still need KYC?" from the same
 * server-side state, so a status that reaches a verdict makes the evaluation —
 * and the additional-details check that gates the same screens — stale. Both
 * are read by the readiness gate, which is not the screen doing the polling.
 */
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

/** Publish the KYC-needed verdict. */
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

/** Publish the additional-details completeness verdict. */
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

/**
 * Everything a KYC submission changes.
 *
 * For the mutations (init, signature upload, identity verification, nominees)
 * whose response is a step receipt rather than a status — nothing to publish,
 * so the derived reads are marked stale instead, one at a time.
 */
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

// ── Portfolio, holdings, transactions, redemption ────────────────────────────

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

/** Everything a redemption changes: units sold move every money figure. */
export function invalidateRedemptionState(queryClient: QueryClient): void {
  markStaleThenRecoverActive(
    queryClient,
    [...moneyKeys(), WEALTH_QUERY_KEYS.orders],
    { context: { ...RECOVERY_CONTEXT, flow: 'wealth_withdraw' } },
  );
}

// ── Funds ────────────────────────────────────────────────────────────────────

/**
 * Publish the fund list.
 *
 * `forceSync` is part of the key because it is a different *request*, not a
 * different fund: a forced sync returns the same funds re-pulled from the AMC.
 * Both variants are written so the screen that forced the sync and the screen
 * that did not agree on what the catalogue contains.
 */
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

/** Publish one fund's in-depth fact sheet. `isin` must already be canonical. */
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
