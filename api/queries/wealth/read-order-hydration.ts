import { WEALTH_QUERY_KEYS } from '@/api/queries/wealth/wealth-query-keys';
import type {
  InvestmentOrderDetailsResponse,
  InvestmentOrderListItem,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import {
  hydrateOrder,
  orderFactsFromRows,
} from '@/lib/wealth/grow-order-facts';
import type { InfiniteData, QueryClient } from '@tanstack/react-query';

/**
 * Reuse dashboard enrichment without extra requests: legacy history/detail
 * fetches can exceed core-server's 20-request-per-minute limit.
 * Ignore incomplete history so partial allotment counts cannot imply a new SIP.
 */
export function readCachedOrderHydration(
  queryClient: QueryClient,
  orders: readonly InvestmentOrderListItem[],
): InvestmentOrderListItem[] {
  const history = queryClient.getQueryData<
    InfiniteData<WealthTransactionListResponse>
  >(WEALTH_QUERY_KEYS.transactions);
  const lastPage = history?.pages[history.pages.length - 1];
  const complete = !!lastPage && lastPage.meta.hasMore === false;
  const facts = complete
    ? orderFactsFromRows(history.pages.flatMap((page) => page.data))
    : undefined;

  const details = new Map<string, InvestmentOrderDetailsResponse>();
  for (const order of orders) {
    const detail = queryClient.getQueryData<InvestmentOrderDetailsResponse>(
      WEALTH_QUERY_KEYS.order(order.id),
    );
    if (detail) details.set(order.id, detail);
  }

  return orders.map((order) => hydrateOrder(order, { facts, details }));
}
