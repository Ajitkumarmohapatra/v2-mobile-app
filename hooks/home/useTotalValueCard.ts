import {
  usePortfolioSummaryQuery,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type {
  OrderFacts,
  TotalValueModel,
} from '@/lib/wealth/total-value-model';
import { buildTotalValueModel } from '@/lib/wealth/total-value-model';
import { useMemo } from 'react';

/**
 * Data for the dashboard's total-value card.
 *
 * Summary and orders are already fetched for the dashboard, so deriving the
 * twelve-month projection here adds no network work.
 */
export function useTotalValueCard(): TotalValueModel {
  const summary = usePortfolioSummaryQuery();
  const orders = useWealthOrdersQuery();

  const orderFacts = useMemo<OrderFacts[]>(
    () =>
      (orders.data?.data ?? [])
        .filter((order) => Boolean(order.id?.trim()))
        .map((order) => ({
          id: order.id,
          sipAmount: order.sipAmount,
          frequency: order.frequency,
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
        orders: orderFacts,
        ordersUnavailable: !orders.data,
      }),
    [orderFacts, orders.data, summary.data, summary.isError],
  );
}
