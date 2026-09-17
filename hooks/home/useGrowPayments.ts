import { useTransactionDetailsMany } from '@/api/queries/wealth/useWealthQueries';
import type {
  FailedPayment,
  InvestmentOrderListItem,
  PendingPayment,
  PortfolioSummaryResponse,
  WithdrawalInProgress,
} from '@/api/types/wealth/portfolio.types';
import type { GrowTransactionRows } from '@/hooks/home/useGrowTransactions';
import { useRecentTransactions } from '@/hooks/home/useRecentTransactions';
import {
  deriveFailedPayments,
  derivePendingPayments,
  deriveWithdrawalsInProgress,
  withdrawalInProgressIds,
} from '@/lib/wealth/grow-payments-model';
import { useMemo } from 'react';

const NO_IDS: string[] = [];

/**
 * True when the summary does not itemise money in transit, so the whole
 * history has to be walked for it. The ledger build (`pendingInvestments`,
 * folded onto `pendingPayments` by the normalizer) and the fixture both do.
 */
export function summaryNeedsHistory(
  summary: PortfolioSummaryResponse | undefined,
): boolean {
  return !!summary && summary.pendingPayments === undefined;
}

/**
 * The three payment strips. Each reads the summary first, then the history
 * for what the summary left out — never a partial aggregate: a strip derived
 * from rows waits for every page it needs.
 *
 * The full walk (`history`) runs only for backends that itemise nothing.
 * Otherwise the two strips no backend publishes yet — bounced debits of the
 * last few days, withdrawals in flight — come from the current month or two
 * (`useRecentTransactions`), which is all they can reach.
 */
export function useGrowPayments(
  summary: PortfolioSummaryResponse | undefined,
  orders: readonly InvestmentOrderListItem[] | undefined,
  history: GrowTransactionRows,
) {
  const needsRecent =
    !!summary &&
    !history.enabled &&
    (summary.failedPayments === undefined ||
      summary.withdrawalsInProgress === undefined);
  const recent = useRecentTransactions(needsRecent);
  const source = history.enabled ? history : recent;
  const { rows, complete } = source;
  const ordersById = useMemo(
    () => new Map((orders ?? []).map((order) => [order.id, order])),
    [orders],
  );

  const pending: PendingPayment[] | undefined = useMemo(
    () =>
      summary?.pendingPayments ??
      (history.complete
        ? derivePendingPayments(history.rows, ordersById)
        : undefined),
    [summary?.pendingPayments, history.complete, history.rows, ordersById],
  );
  const failed: FailedPayment[] | undefined = useMemo(
    () =>
      summary?.failedPayments ??
      (complete ? deriveFailedPayments(rows) : undefined),
    [summary?.failedPayments, complete, rows],
  );

  // The list says a withdrawal is in progress; only its detail says when the
  // money lands. One detail read per in-progress withdrawal, and none once
  // the summary publishes the strip itself.
  const withdrawalIds = useMemo(
    () =>
      summary?.withdrawalsInProgress === undefined && complete
        ? withdrawalInProgressIds(rows)
        : NO_IDS,
    [summary?.withdrawalsInProgress, complete, rows],
  );
  const withdrawalDetails = useTransactionDetailsMany(withdrawalIds);
  const withdrawals: WithdrawalInProgress[] | undefined = useMemo(() => {
    if (summary?.withdrawalsInProgress !== undefined)
      return summary.withdrawalsInProgress;
    if (!complete) return undefined;
    const expectedCreditOnById = new Map(
      Array.from(withdrawalDetails, ([id, detail]) => [
        id,
        detail.expectedAllotmentAt,
      ]),
    );
    return deriveWithdrawalsInProgress(rows, expectedCreditOnById);
  }, [summary?.withdrawalsInProgress, complete, rows, withdrawalDetails]);

  return {
    pending,
    failed,
    withdrawals,
    error: source.enabled && source.error,
    refreshing: source.refreshing,
    retry: source.retry,
  };
}
