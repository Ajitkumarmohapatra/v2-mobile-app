import { useTransactionMonthQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthTransactionItem } from '@/api/types/wealth';
import type { GrowTransactionRows } from '@/hooks/home/useGrowTransactions';
import { failedPaymentWindow } from '@/lib/wealth/grow-dashboard-model';
import { useEffect, useMemo } from 'react';

/** `YYYY-MM` of an IST day key. */
function monthOf(dayKey: string): string {
  return dayKey.slice(0, 7);
}

/**
 * The months the dashboard's "didn't go through" window can touch: this one,
 * and the previous one while the window still reaches back into it.
 */
export function recentTransactionMonths(now = new Date()): string[] {
  const window = failedPaymentWindow(now);
  const months = [monthOf(window.to)];
  if (window.from && monthOf(window.from) !== months[0])
    months.push(monthOf(window.from));
  return months;
}

function useDrainedMonth(month: string, enabled: boolean) {
  const query = useTransactionMonthQuery(month, { enabled });
  const { hasNextPage, isFetching, isError, fetchNextPage } = query;
  useEffect(() => {
    if (enabled && hasNextPage && !isFetching && !isError)
      void fetchNextPage({ cancelRefetch: false });
  }, [enabled, hasNextPage, isFetching, isError, fetchNextPage]);
  return query;
}

/**
 * Only the rows a dashboard strip can act on: the failed debits of the last
 * `FAILED_PAYMENT_WINDOW_DAYS` days and any withdrawal still in flight. Both
 * live in the current month or the one before it, so two month reads replace
 * a walk over the whole history — the walk stays for backends that publish
 * no in-transit list at all (`useGrowTransactions`).
 */
export function useRecentTransactions(enabled: boolean): GrowTransactionRows {
  const months = useMemo(() => recentTransactionMonths(), []);
  const [current, previous = current] = months;
  const wantsPrevious = months.length > 1;
  const currentQuery = useDrainedMonth(current, enabled);
  const previousQuery = useDrainedMonth(previous, enabled && wantsPrevious);
  const queries = wantsPrevious
    ? [currentQuery, previousQuery]
    : [currentQuery];

  const currentPages = currentQuery.data?.pages;
  const previousPages = wantsPrevious ? previousQuery.data?.pages : undefined;
  const rows = useMemo(() => {
    const unique = new Map<string, WealthTransactionItem>();
    for (const page of [...(currentPages ?? []), ...(previousPages ?? [])])
      for (const row of page.data) unique.set(row.id, row);
    return [...unique.values()];
  }, [currentPages, previousPages]);

  const complete = queries.every(
    (query) => !!query.data && !query.hasNextPage && !query.isError,
  );
  return {
    enabled,
    rows,
    complete,
    error: enabled && queries.some((query) => query.isError),
    refreshing: queries.some((query) => query.isFetching),
    retry: () =>
      Promise.all(
        queries.map((query) => query.refetch({ cancelRefetch: false })),
      ),
  };
}
