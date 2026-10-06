import type {
  InvestmentOrderListItem,
  OrderCancellation,
} from '../../api/types/wealth/portfolio.types';
import type { InvestmentOrderDetailsResponse } from '../../api/types/wealth/sip-ops.types';
import {
  TransactionDisplayStatus,
  TransactionDisplayType,
  type WealthTransactionItem,
} from '../../api/types/wealth/transaction.types';
import { isLiveSipStatus } from './sip-order-status';
import {
  getTransactionOrderId,
  statusToken,
  token,
} from './transaction-identity';

export interface OrderTransactionFacts {
  allottedCount: number;
  failedCount: number;
  pendingAmount: number;
  earliestExpectedAllotmentAt: string | null;
}

const INVESTED = statusToken(TransactionDisplayStatus.INVESTED);
const FAILED = statusToken(TransactionDisplayStatus.FAILED);
const PAYMENT_RECEIVED = statusToken(TransactionDisplayStatus.PAYMENT_RECEIVED);
const ORDER_CANCELLED = 'order_cancelled';

export const MAX_ORDER_DETAIL_LOOKUPS = 6;

export function orderFactsFromRows(
  rows: readonly WealthTransactionItem[],
): Map<string, OrderTransactionFacts> {
  const facts = new Map<string, OrderTransactionFacts>();
  for (const row of rows) {
    if (token(row.type) !== TransactionDisplayType.INVESTMENT) continue;
    const orderId = getTransactionOrderId(row);
    if (!orderId) continue;
    const current = facts.get(orderId) ?? {
      allottedCount: 0,
      failedCount: 0,
      pendingAmount: 0,
      earliestExpectedAllotmentAt: null,
    };
    const status = statusToken(row.status);
    if (status === INVESTED) current.allottedCount += 1;
    else if (status === FAILED) current.failedCount += 1;
    else if (status === PAYMENT_RECEIVED) {
      current.pendingAmount += Number.isFinite(row.amount) ? row.amount : 0;
      const expected = row.expectedAllotmentAt?.trim() || null;
      if (
        expected &&
        (!current.earliestExpectedAllotmentAt ||
          expected < current.earliestExpectedAllotmentAt)
      )
        current.earliestExpectedAllotmentAt = expected;
    }
    facts.set(orderId, current);
  }
  return facts;
}

/**
 * True when at least one order is missing a count the history can supply and
 * the backend has not said its state itself. The ledger build publishes
 * `orderState` and `pendingAmount` on every order, so it never needs the walk.
 */
export function ordersNeedHistory(
  orders: readonly InvestmentOrderListItem[],
): boolean {
  return orders.some(
    (order) =>
      order.orderState === undefined &&
      (order.allottedCount === undefined ||
        order.failedCount === undefined ||
        order.pendingAmount === undefined),
  );
}

export function orderDetailLookupIds(
  orders: readonly InvestmentOrderListItem[],
): string[] {
  return orders
    .filter(
      (order) =>
        isLiveSipStatus(order.status) &&
        order.allottedCount === 0 &&
        (order.nextInstallmentDate === undefined ||
          (order.systematic === false &&
            order.earliestExpectedAllotmentAt == null)),
    )
    .map((order) => order.id)
    .slice(0, MAX_ORDER_DETAIL_LOOKUPS);
}

export interface OrderHydrationSources {
  facts?: ReadonlyMap<string, OrderTransactionFacts>;
  details?: ReadonlyMap<string, InvestmentOrderDetailsResponse>;
}

function deriveCancellation(
  order: InvestmentOrderListItem,
): OrderCancellation | null | undefined {
  return token(order.status) === ORDER_CANCELLED ? undefined : null;
}

export function hydrateOrder(
  order: InvestmentOrderListItem,
  sources: OrderHydrationSources,
): InvestmentOrderListItem {
  const facts = sources.facts?.get(order.id);
  const rowsKnown = sources.facts !== undefined;
  const details = sources.details?.get(order.id);
  const hydrated: InvestmentOrderListItem = { ...order };

  if (order.allottedCount === undefined && rowsKnown) {
    const counted = facts?.allottedCount ?? 0;
    hydrated.allottedCount =
      (order.investedAmount ?? 0) > 0 ? Math.max(1, counted) : counted;
  }
  if (order.failedCount === undefined && rowsKnown)
    hydrated.failedCount = facts?.failedCount ?? 0;
  if (order.pendingAmount === undefined && rowsKnown)
    hydrated.pendingAmount = facts?.pendingAmount ?? 0;
  if (order.earliestExpectedAllotmentAt === undefined && (rowsKnown || details))
    hydrated.earliestExpectedAllotmentAt =
      facts?.earliestExpectedAllotmentAt ??
      details?.unitsAllocationDate ??
      null;
  if (order.startDate === undefined && details)
    hydrated.startDate = details.startDate;
  if (order.activatedAt === undefined && details)
    hydrated.activatedAt = details.activatedAt;
  if (order.nextInstallmentDate === undefined && details)
    hydrated.nextInstallmentDate = details.nextInstallmentDate;
  if (order.cancellation === undefined)
    hydrated.cancellation = deriveCancellation(order);
  return hydrated;
}
