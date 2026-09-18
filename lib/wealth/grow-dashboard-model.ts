import type {
  GrowOrderState,
  InvestmentOrderListItem,
  PendingPayment,
} from '../../api/types/wealth/portfolio.types';
import { isLiveSipStatus } from './sip-order-status';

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
/**
 * The "still getting invested" strip's two lines, from the amount the summary
 * (or order) reports and the itemised payments behind it. The count is only
 * quoted when the rows actually add up to the amount; otherwise the strip
 * points at the sheet instead of stating a number the sheet would contradict.
 */
export function pendingTransitCopy(
  pendingAmount: number,
  pending: readonly PendingPayment[] | undefined,
  earliestExpectedAllotmentAt?: string | null,
): { title: string; subtitle: string } {
  const title = `${growMoney(pendingAmount)} of this is still getting invested`;
  const matches =
    pending !== undefined &&
    Math.abs(
      pending.reduce((sum, payment) => sum + payment.amount, 0) - pendingAmount,
    ) < 0.01;
  if (!matches || !pending) return { title, subtitle: 'View payment details' };

  const late = pending.find((payment) => payment.late);
  const firstExpected =
    earliestExpectedAllotmentAt ??
    pending
      .map((payment) => payment.expectedAllotmentAt)
      .filter((date): date is string => !!date)
      .sort()[0];
  const expectedLabel = growDate(late ? late.latestAllotmentAt : firstExpected);
  const count = `${pending.length} ${pending.length === 1 ? 'payment' : 'payments'}`;
  const when = expectedLabel
    ? ` · ${late ? 'with you by' : 'first one invested by'} ${expectedLabel}`
    : '';
  return { title, subtitle: `${count}${when}` };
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

/**
 * Confirmed and nothing allotted yet — the banner is the order's receipt until
 * its first units land. The ledger build says so itself: `getting_invested`
 * is its state for a placed order with no allotment on the books. Older
 * builds carry counts instead.
 */
export function isFreshOrder(order: InvestmentOrderListItem): boolean {
  if (!isCollectingOrder(order) || order.cancellation !== null) return false;
  if (order.allottedCount !== undefined)
    return order.allottedCount === 0 && order.failedCount === 0;
  return order.orderState === 'getting_invested';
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
/**
 * The ledger build's `orderState` speaks a coarser dialect than this app's:
 * `getting_invested` covers an order that has debited nothing yet (this
 * app's `starts`), `active` covers an allotted lumpsum (`invested`), and
 * `needs_you` means a setup still in progress — for which the setup line,
 * not a state word, is the row's message. Only the live-order states are
 * adopted; `under_review` (a failed SIP core-server is looking at) is the
 * one non-live state with a word of its own.
 */
function refineBackendState(
  order: InvestmentOrderListItem,
  state: GrowOrderState,
): GrowOrderState {
  if (state === 'getting_invested' && !order.pendingAmount) return 'starts';
  if (state === 'active' && order.systematic === false) return 'invested';
  return state;
}

export function resolveGrowOrderState(
  order: InvestmentOrderListItem,
): GrowOrderState | null {
  if (order.cancellation)
    return order.cancellation.source === 'user' ? 'stopped' : 'not_collecting';
  if (order.orderState === 'under_review') return 'under_review';
  if (!isLiveSipStatus(order.status) || order.status === 'order_paused')
    return null;
  if (order.orderState) return refineBackendState(order, order.orderState);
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
  under_review: 'Under review',
  getting_invested: 'Getting invested',
  invested: 'Invested',
  active: 'Active',
};
/**
 * Allotted value plus money in transit. The ledger build already folds the
 * pending amount into `currentValue` (`valueIncludesPending`); older builds
 * report the folio alone and the pending money is added here.
 */
export function orderValue(order: InvestmentOrderListItem): number | null {
  if (order.currentValue !== null && Number.isFinite(order.currentValue))
    return (
      order.currentValue +
      (order.valueIncludesPending ? 0 : (order.pendingAmount ?? 0))
    );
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

/** Saturday or Sunday, from a `YYYY-MM-DD` day key. */
export function isWeekendDayKey(dayKey: string): boolean {
  const day = new Date(`${dayKey}T00:00:00Z`).getUTCDay();
  return day === 0 || day === 6;
}

const PAYMENT_KIND_LABEL = {
  daily: 'Daily SIP',
  monthly: 'Monthly SIP',
  lumpsum: 'One-time',
} as const;

/**
 * "Daily SIP" / "Monthly SIP" / "One-time" for a payment in transit. The
 * backend stamps `orderKind`; the interim source does not, so the owning order
 * is looked up instead. Unknown stays a plain "Investment".
 */
export function paymentKindLabel(
  payment: Pick<PendingPayment, 'orderKind' | 'investmentOrderId'>,
  orders: readonly InvestmentOrderListItem[],
): string {
  const kind = payment.orderKind;
  if (kind === 'daily' || kind === 'monthly' || kind === 'lumpsum') {
    return PAYMENT_KIND_LABEL[kind];
  }
  // 'sip' or unknown: the cadence lives on the owning order.
  const order = orders.find((row) => row.id === payment.investmentOrderId);
  if (!order) return kind === 'sip' ? 'SIP' : 'Investment';
  if (order.systematic === false) return PAYMENT_KIND_LABEL.lumpsum;
  const frequency = order.frequency?.toLowerCase();
  return frequency === 'monthly'
    ? PAYMENT_KIND_LABEL.monthly
    : PAYMENT_KIND_LABEL.daily;
}
