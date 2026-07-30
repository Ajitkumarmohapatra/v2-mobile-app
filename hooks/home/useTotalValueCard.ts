import { useMemo } from 'react';

import {
  usePortfolioSummaryQuery,
  useTransactionsQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  OrderFacts,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { buildTotalValueModel } from '@/lib/wealth/total-value-model';

/**
 * Data for the dashboard's total-value card.
 *
 * Summary and orders are already fetched for the dashboard, so joining them
 * here costs nothing. Transactions are the one addition, and they are strictly
 * additive: they carry the streak, the allotment-pending state and the
 * settlement state, and when they fail the card still renders every figure the
 * summary knows. Nothing on this card waits on them.
 */
export function useTotalValueCard(): TotalValueModel {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();
  const transactions = useTransactionsQuery();

  // Every order is handed over, cancellations aside — which of them debit, and
  // how many funds they add up to, is the model's decision to make. Filtering
  // to "active" here is what let a paused order's rupees into a next-debit
  // total, because the app's active test is "not pending and not terminal".
  const allOrders = useMemo<OrderFacts[]>(
    () =>
      (orders.data?.data ?? [])
        .filter(
          (order) =>
            Boolean(order.id?.trim()) &&
            order.status?.trim().toLowerCase() !== 'order_cancelled',
        )
        .map((order) => ({
          id: order.id,
          isin: order.isin,
          sipAmount: order.sipAmount,
          frequency: order.frequency,
          createdAt: order.createdAt,
          status: order.status,
        })),
    [orders.data?.data],
  );

  return useMemo(
    () =>
      buildTotalValueModel({
        summary: summary.data,
        // Cached data still describes the portfolio; only an error with nothing
        // to fall back on means the card genuinely cannot say.
        summaryFailed: summary.isError && !summary.data,
        orders: allOrders,
        transactions: transactions.data?.data,
      }),
    [allOrders, summary.data, summary.isError, transactions.data?.data],
  );
}
