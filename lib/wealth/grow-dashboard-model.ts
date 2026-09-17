import type {
  FailedPayment,
  GrowOrderState,
  InvestmentOrderListItem,
} from '../../api/types/wealth/portfolio.types';
import { isLiveSipStatus } from './sip-order-status';
import {
  getTransactionDayKey,
  transactionDayKeyDaysAgo,
} from './transaction-display';

export function growMoney(value: number): string {
  const absoluteValue = Math.abs(value);
  const fractionDigits = absoluteValue < 1000 ? 2 : 0;
  return `₹${absoluteValue.toLocaleString('en-IN', {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  })}`;
}
export function growDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        timeZone: 'Asia/Kolkata',
      });
}
export function isCollectingOrder(
  order: Pick<
    InvestmentOrderListItem,
    'status' | 'cancellation' | 'orderState'
  >,
): boolean {
  return (
    isLiveSipStatus(order.status) &&
    order.status !== 'order_paused' &&
    !order.cancellation &&
    order.orderState !== 'stopped' &&
    order.orderState !== 'not_collecting'
  );
}

export function isFreshOrder(order: InvestmentOrderListItem): boolean {
  return (
    isCollectingOrder(order) &&
    order.allottedCount === 0 &&
    order.failedCount === 0 &&
    order.cancellation === null
  );
}

export function confirmedOrderStatusLine(
  order: InvestmentOrderListItem,
): string {
  if (order.pendingAmount) {
    const expected = growDate(order.earliestExpectedAllotmentAt);
    const collected = `${growMoney(order.pendingAmount)} collected`;
    return expected ? `${collected} · invested by ${expected}` : collected;
  }
  const first = growDate(order.nextInstallmentDate ?? order.startDate);
  return first ? `First payment on ${first}` : 'No action needed';
}
export function resolveGrowOrderState(
  order: InvestmentOrderListItem,
): GrowOrderState | null {
  if (order.cancellation)
    return order.cancellation.source === 'user' ? 'stopped' : 'not_collecting';
  if (order.orderState) return order.orderState;
  if (!isLiveSipStatus(order.status) || order.status === 'order_paused')
    return null;
  if (
    order.allottedCount === undefined ||
    order.failedCount === undefined ||
    order.pendingAmount === undefined
  )
    return null;
  const held = order.allottedCount > 0;
  const moving = order.pendingAmount > 0;
  if (!held && !moving && order.failedCount > 0) return 'needs_you';
  if (!held && moving) return 'getting_invested';
  if (!held) return 'starts';
  return order.systematic ? 'active' : 'invested';
}
export const GROW_ORDER_LABEL: Record<GrowOrderState, string> = {
  stopped: 'Stopped',
  not_collecting: 'Not collecting',
  starts: 'Starts',
  needs_you: 'Needs you',
  getting_invested: 'Getting invested',
  invested: 'Invested',
  active: 'Active',
};
export function orderValue(order: InvestmentOrderListItem): number | null {
  if (order.currentValue !== null && Number.isFinite(order.currentValue))
    return order.currentValue + (order.pendingAmount ?? 0);
  if (order.allottedCount === 0 && order.pendingAmount !== undefined)
    return order.pendingAmount;
  return null;
}
export function nextDebitDate(
  orders: readonly InvestmentOrderListItem[],
): string | null {
  return (
    orders
      .filter((order) => order.systematic && isCollectingOrder(order))
      .map((order) => order.nextInstallmentDate)
      .filter((date): date is string => Boolean(date && growDate(date)))
      .sort()[0] ?? null
  );
}
export function orderDateLine(order: InvestmentOrderListItem): string | null {
  const state = resolveGrowOrderState(order);
  const stopped = growDate(order.cancellation?.at);
  if (state === 'stopped')
    return stopped ? `Stopped ${stopped} · no next debit` : 'No next debit';
  if (state === 'not_collecting') return 'No next debit';
  const start = growDate(order.startDate);
  const next = growDate(order.nextInstallmentDate);
  const startLabel = start
    ? `${state === 'starts' ? 'Starts' : 'Started'} ${start}`
    : null;
  const noNextDebit =
    order.systematic === false || order.nextInstallmentDate === null;
  const nextLabel = next ? `next ${next}` : null;
  return (
    [startLabel, nextLabel ?? (noNextDebit ? 'no next debit' : null)]
      .filter(Boolean)
      .join(' · ') || null
  );
}
export function orderDateNote(order: InvestmentOrderListItem): string | null {
  if (order.systematic === false) {
    const investedOn = growDate(order.startDate ?? order.createdAt);
    return investedOn ? `Invested on ${investedOn}` : null;
  }
  const since = growDate(order.createdAt);
  return since ? `Since ${since}` : null;
}

export function orderFirstPaymentDate(
  order: InvestmentOrderListItem,
): string | null {
  if (resolveGrowOrderState(order) !== 'starts') return null;
  return growDate(order.nextInstallmentDate ?? order.startDate);
}

export function orderStoppedLine(
  order: InvestmentOrderListItem,
): string | null {
  const state = resolveGrowOrderState(order);
  if (state === 'stopped') {
    const stopped = growDate(order.cancellation?.at);
    return stopped ? `Stopped ${stopped} · no next debit` : 'No next debit';
  }
  if (state === 'not_collecting') return 'No next debit';
  return null;
}

export function confirmedCadence(
  orders: readonly InvestmentOrderListItem[],
): string {
  const amounts = new Map<string, number>();
  for (const order of orders) {
    const cadence = !order.systematic
      ? 'one-time'
      : (order.frequency?.toLowerCase() ?? '');
    amounts.set(cadence, (amounts.get(cadence) ?? 0) + order.sipAmount);
  }
  return Array.from(
    amounts,
    ([cadence, amount]) => `₹${amount.toLocaleString('en-IN')} ${cadence}`,
  ).join(' · ');
}

export const FAILED_PAYMENT_WINDOW_DAYS = 3;

export interface FailedPaymentWindow {
  from: string;
  to: string;
}

export function failedPaymentWindow(now = new Date()): FailedPaymentWindow {
  return {
    from: transactionDayKeyDaysAgo(FAILED_PAYMENT_WINDOW_DAYS, now) ?? '',
    to: getTransactionDayKey(now) ?? '',
  };
}

export function recentFailedPayments(
  failed: readonly FailedPayment[],
  window: FailedPaymentWindow,
): FailedPayment[] {
  return failed.filter((payment) => {
    const day = getTransactionDayKey(payment.failedOn);
    return day !== null && day >= window.from && day <= window.to;
  });
}
