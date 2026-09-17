import { useTransactionsQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import { useEffect, useMemo } from 'react';

export interface GrowTransactionRows {
  /** Whether this walk is running at all — off when nothing needs the full history. */
  enabled: boolean;
  rows: WealthTransactionItem[];
  complete: boolean;
  error: boolean;
  refreshing: boolean;
  retry: () => Promise<unknown>;
}

export function useGrowTransactions(enabled: boolean): GrowTransactionRows {
  const transactions = useTransactionsQuery({ enabled });
  const { hasNextPage, isFetching, isError, fetchNextPage } = transactions;
  useEffect(() => {
    if (enabled && hasNextPage && !isFetching && !isError)
      void fetchNextPage({ cancelRefetch: false });
  }, [enabled, hasNextPage, isFetching, isError, fetchNextPage]);
  const rows = useMemo(() => {
    const unique = new Map(
      transactions.data?.pages
        .flatMap((page) => page.data)
        .map((row) => [row.id, row]),
    );
    return [...unique.values()];
  }, [transactions.data]);
  return {
    enabled,
    rows,
    complete: !!transactions.data && !hasNextPage && !isError,
    error: enabled && isError,
    refreshing: isFetching,
    retry: () => transactions.refetch({ cancelRefetch: false }),
  };
}
