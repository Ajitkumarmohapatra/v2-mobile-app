import { useTransactionDetailsMany } from '@/api/queries/wealth/useWealthQueries';
import type {
  FailedPayment,
  InvestmentOrderListItem,
  PendingPayment,
  PortfolioSummaryResponse,
  WithdrawalInProgress,
} from '@/api/types/wealth/portfolio.types';
import type { GrowTransactionRows } from '@/hooks/home/useGrowTransactions';
import {
  deriveFailedPayments,
  derivePendingPayments,
  deriveWithdrawalsInProgress,
  withdrawalInProgressIds,
} from '@/lib/wealth/grow-payments-model';
import { useMemo } from 'react';

const NO_IDS: string[] = [];

export function summaryNeedsHistory(
  summary: PortfolioSummaryResponse | undefined,
): boolean {
  return (
    !!summary &&
    (summary.pendingPayments === undefined ||
      summary.failedPayments === undefined ||
      summary.withdrawalsInProgress === undefined)
  );
}

export function useGrowPayments(
  summary: PortfolioSummaryResponse | undefined,
  orders: readonly InvestmentOrderListItem[] | undefined,
  history: GrowTransactionRows,
) {
  const needsTransactions = summaryNeedsHistory(summary);
  const { rows, complete } = history;
  const ordersById = useMemo(
    () => new Map((orders ?? []).map((order) => [order.id, order])),
    [orders],
  );

  const pending: PendingPayment[] | undefined = useMemo(
    () =>
      summary?.pendingPayments ??
      (complete ? derivePendingPayments(rows, ordersById) : undefined),
    [summary?.pendingPayments, complete, rows, ordersById],
  );
  const failed: FailedPayment[] | undefined = useMemo(
    () =>
      summary?.failedPayments ??
      (complete ? deriveFailedPayments(rows) : undefined),
    [summary?.failedPayments, complete, rows],
  );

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
    error: needsTransactions && history.error,
    refreshing: history.refreshing,
    retry: history.retry,
  };
}
