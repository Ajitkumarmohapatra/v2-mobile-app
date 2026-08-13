import { useWealthOrdersQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  buildRecentSipOrders,
  type RecentSipOrder,
} from '@/lib/wealth/recent-orders-model';
import { useMemo } from 'react';

export function useRecentSipOrders(): RecentSipOrder[] {
  const orders = useWealthOrdersQuery();
  const data = orders.data?.data;

  return useMemo(() => buildRecentSipOrders(data ?? [], Date.now()), [data]);
}
