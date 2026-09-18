import type {
  InvestmentOrderListItem,
  PendingPayment,
  PortfolioSummaryResponse,
} from '@/api/types/wealth/portfolio.types';
import type { GrowTransactionRows } from '@/hooks/home/useGrowTransactions';
import { derivePendingPayments } from '@/lib/wealth/grow-payments-model';
import { useMemo } from 'react';

/**
 * True when the summary does not itemise money in transit, so the whole
 * history has to be walked for it. The ledger build (`pendingInvestments`,
 * folded onto `pendingPayments` by the normalizer) does.
 */
export function summaryNeedsHistory(
  summary: PortfolioSummaryResponse | undefined,
): boolean {
  return !!summary && summary.pendingPayments === undefined;
}

/**
 * The money-in-transit strip. It reads the summary first and the history only
 * for a backend that itemises nothing — never a partial aggregate: a strip
 * derived from rows waits for every page it needs.
 */
export function useGrowPayments(
  summary: PortfolioSummaryResponse | undefined,
  orders: readonly InvestmentOrderListItem[] | undefined,
  history: GrowTransactionRows,
) {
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

  return {
    pending,
    error: history.enabled && history.error,
    refreshing: history.refreshing,
    retry: history.retry,
  };
}
