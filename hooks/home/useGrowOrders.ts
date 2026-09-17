import {
  useInvestmentOrderDetailsMany,
  useWealthOrdersQuery,
} from '@/api/queries/wealth/useWealthQueries';
import type { InvestmentOrderListItem } from '@/api/types/wealth';
import {
  useGrowTransactions,
  type GrowTransactionRows,
} from '@/hooks/home/useGrowTransactions';
import {
  hydrateOrder,
  orderDetailLookupIds,
  orderFactsFromRows,
  ordersNeedHistory,
} from '@/lib/wealth/grow-order-facts';
import { useMemo } from 'react';

const NO_ORDERS: InvestmentOrderListItem[] = [];

export function useGrowOrders(options: { historyWanted: boolean }): {
  query: ReturnType<typeof useWealthOrdersQuery>;
  data: InvestmentOrderListItem[] | undefined;
  history: GrowTransactionRows;
} {
  const query = useWealthOrdersQuery();
  const raw = query.data?.data ?? NO_ORDERS;

  const needsHistory = useMemo(() => ordersNeedHistory(raw), [raw]);
  const history = useGrowTransactions(needsHistory || options.historyWanted);
  const facts = useMemo(
    () => (history.complete ? orderFactsFromRows(history.rows) : undefined),
    [history.complete, history.rows],
  );

  const counted = useMemo(
    () => raw.map((order) => hydrateOrder(order, { facts })),
    [raw, facts],
  );
  const detailIds = useMemo(() => orderDetailLookupIds(counted), [counted]);
  const details = useInvestmentOrderDetailsMany(detailIds);

  const data = useMemo(
    () =>
      query.data === undefined
        ? undefined
        : raw.map((order) => hydrateOrder(order, { facts, details })),
    [query.data, raw, facts, details],
  );

  return { query, data, history };
}
