import { useWealthOrdersQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  buildRecentSipOrders,
  type RecentSipOrder,
} from '@/lib/wealth/recent-orders-model';
import { useMemo } from 'react';

/**
 * SIPs that went live in the last 24 hours, for the strip above Total value.
 *
 * Reads the investment-order list the dashboard already has in cache — same
 * query key, so this mounts no extra request.
 *
 * The window is measured once per order list rather than on a timer: a card
 * that ages past 24h while the user sits on home drops on the next refetch, and
 * a ticking clock here would re-render the whole strip every second to retire a
 * card nobody is looking at.
 */
export function useRecentSipOrders(): RecentSipOrder[] {
  const orders = useWealthOrdersQuery();
  const data = orders.data?.data;

  return useMemo(() => buildRecentSipOrders(data ?? [], Date.now()), [data]);
}
