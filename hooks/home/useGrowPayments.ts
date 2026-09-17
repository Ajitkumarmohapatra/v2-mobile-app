import { useTransactionsQuery } from '@/api/queries/wealth/useWealthQueries';
import type {
  FailedPayment,
  PendingPayment,
  PortfolioSummaryResponse,
} from '@/api/types/wealth/portfolio.types';
import { useEffect, useMemo } from 'react';

/** Legacy transaction pages are only an interim source, never a partial aggregate. */
export function useGrowPayments(summary: PortfolioSummaryResponse | undefined) {
  const needsTransactions =
    !!summary &&
    (summary.pendingPayments === undefined ||
      summary.failedPayments === undefined);
  const transactions = useTransactionsQuery({ enabled: needsTransactions });
  const { hasNextPage, isFetching, isError, fetchNextPage } = transactions;
  useEffect(() => {
    if (needsTransactions && hasNextPage && !isFetching && !isError)
      void fetchNextPage();
  }, [needsTransactions, hasNextPage, isFetching, isError, fetchNextPage]);
  const complete = !!transactions.data && !hasNextPage && !isError;
  const rows = useMemo(() => {
    const unique = new Map(
      transactions.data?.pages
        .flatMap((page) => page.data)
        .map((row) => [row.id, row]),
    );
    return [...unique.values()].filter((row) => row.type === 'investment');
  }, [transactions.data]);
  const pending: PendingPayment[] | undefined =
    summary?.pendingPayments ??
    (complete
      ? rows
          .filter((row) => row.status === 'payment_received')
          .map((row) => ({
            transactionId: row.id,
            investmentOrderId: row.investmentOrderId ?? null,
            orderKind: null,
            amount: row.amount,
            debitedOn: null,
            expectedAllotmentAt: null,
            latestAllotmentAt: null,
            late: false,
          }))
      : undefined);
  const failed: FailedPayment[] | undefined =
    summary?.failedPayments ??
    (complete
      ? rows
          .filter((row) => row.status === 'failed')
          .map((row) => ({
            transactionId: row.id,
            investmentOrderId: row.investmentOrderId ?? null,
            amount: row.amount,
            // The row's date is the debit day, which is the day it failed.
            failedOn: row.date,
            code: 'other' as const,
            retryable: false,
          }))
      : undefined);
  return {
    pending,
    failed,
    error: needsTransactions && isError,
    refreshing: isFetching,
    retry: () => transactions.refetch({ cancelRefetch: false }),
  };
}
