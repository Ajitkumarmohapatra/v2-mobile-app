/**
 * Everything the dashboard's total-value card shows, derived in one place.
 *
 * The card renders four facts — a hero value, invested, returns, and a single
 * contextual row — and every one of them has a state where the honest answer is
 * "we don't know". Deriving them here keeps that judgement out of the component
 * and in code that can be reasoned about on its own.
 *
 * Two rules run through the whole file:
 *
 *  1. Money that has left the bank without units allotted reads `Updating`,
 *     never `₹0`. A zero in that window reads as a failed payment.
 *  2. Invested and returns blank together. A live invested figure next to a
 *     stale return is worse than admitting both are unknown.
 */

import type { PortfolioSummaryResponse } from '../../api/types/wealth/portfolio.types';
import type { WealthTransactionItem } from '../../api/types/wealth/transaction.types';

/**
 * The subset of an investment order this model needs.
 *
 * An investment order is one SIP instruction. It is not a fund: two orders can
 * run into the same scheme, and an order that is paused or still activating
 * holds a fund without debiting for it. Anything this card says about "funds"
 * has to be counted off `isin`, and anything it says about money leaving the
 * bank has to be counted off the orders that are actually live.
 */
export interface OrderFacts {
  id: string;
  /** The scheme the order buys. Null when the order list could not join it. */
  isin: string | null;
  sipAmount: number;
  frequency: string;
  /** Its time component, when present, is the hour money is actually debited. */
  createdAt: string | null;
  status: string;
}

export interface TotalValueInput {
  summary: PortfolioSummaryResponse | undefined;
  summaryFailed: boolean;
  /** Every non-cancelled order. The model decides which of them debit. */
  orders: readonly OrderFacts[];
  transactions: readonly WealthTransactionItem[] | undefined;
  now?: Date;
}

export type HeroValue =
  | { kind: 'amount'; value: number }
  | { kind: 'updating' }
  | { kind: 'unknown' };

export type ReturnsValue =
  | { kind: 'figures'; amount: number; percent: number }
  | { kind: 'updating' }
  | { kind: 'unknown' };

/** A debit date the user can read, plus the hour when the order carries one. */
export interface DebitWhen {
  /** `today`, `tomorrow`, a weekday inside a week, otherwise `12 Aug`. */
  dayLabel: string;
  /** `9 AM` / `9:30 AM`, or null when `createdAt` was date-only. */
  timeLabel: string | null;
}

export type ContextRow =
  | { kind: 'failed' }
  | { kind: 'settling'; amount: number }
  | { kind: 'paused'; sipId: string }
  | { kind: 'nextDebit'; amount: number; when: DebitWhen | null }
  | {
      kind: 'multiFund';
      /** Distinct schemes, not orders. */
      fundCount: number;
      amount: number;
      when: DebitWhen | null;
    };

export interface TotalValueModel {
  hero: HeroValue;
  invested: number | null;
  returns: ReturnsValue;
  /** Null hides the chip entirely — a streak of nothing is not a streak. */
  streakDays: number | null;
  /** Null ends the card after the cell pair. */
  row: ContextRow | null;
}

/** Past this many glyphs the hero and cells step down a size. */
const HERO_GLYPH_BREAKPOINT = 9;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** A debit the provider has confirmed. */
const SETTLED_STATUSES = new Set(['successful', 'invested', 'success']);

/** Money has moved, units have not been allotted. */
const IN_FLIGHT_STATUSES = new Set([
  'payment_received',
  'processing',
  'submitted',
  'pending',
]);

/**
 * The one order status that actually takes money on a schedule.
 *
 * Deliberately a whitelist. Asking "not pending and not terminal" instead
 * counts a paused SIP, and counts any status the app has never heard of, which
 * is how a stale order came to add its rupees to a next-debit total the bank
 * will never take.
 */
const DEBITING_STATUS = 'order_active';

/** Transaction types that take money out rather than put it in. */
const OUTBOUND_TYPES = new Set(['withdrawal', 'redemption', 'redeem']);

function token(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function startOfDay(date: Date): Date {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function daysBetween(from: Date, to: Date): number {
  return Math.round(
    (startOfDay(to).getTime() - startOfDay(from).getTime()) / MS_PER_DAY,
  );
}

/**
 * Whether a timestamp actually carries a clock.
 *
 * A date-only `createdAt` tells us nothing about the hour of the debit, and
 * defaulting to midnight would state a time the user was never given.
 */
export function hasTimeComponent(value: string | null | undefined): boolean {
  return /\d{1,2}:\d{2}/.test(String(value ?? ''));
}

/** Glyph count of the rendered hero string — the scale breakpoint reads this. */
export function heroGlyphCount(text: string): number {
  return Array.from(text).length;
}

/** True once the hero string is long enough that the card must step down. */
export function isCompactScale(heroText: string): boolean {
  return heroGlyphCount(heroText) > HERO_GLYPH_BREAKPOINT;
}

/**
 * Money going in.
 *
 * Matched by excluding the outbound types rather than by looking for `sip`.
 * The type field is a free string the provider fills, and a purchase that came
 * back labelled `purchase` or `installment` is still a debit — reading it as
 * "not a SIP" silently emptied the streak and the next-debit date on accounts
 * that plainly had both.
 */
function inboundTransactions(
  transactions: readonly WealthTransactionItem[] | undefined,
): WealthTransactionItem[] {
  return (transactions ?? []).filter(
    (item) => !OUTBOUND_TYPES.has(token(item.type)),
  );
}

/** Orders that debit on a schedule — the only ones whose money is "next". */
export function debitingOrders(
  orders: readonly OrderFacts[],
): readonly OrderFacts[] {
  return orders.filter((order) => token(order.status) === DEBITING_STATUS);
}

/**
 * How many distinct schemes the debiting orders buy.
 *
 * Counted off `isin`, so two orders into the same fund are one fund. An order
 * whose scheme the list could not join counts on its own — it is certainly a
 * holding, just not one we can name.
 */
export function countFunds(orders: readonly OrderFacts[]): number {
  const schemes = new Set<string>();
  let unknown = 0;
  for (const order of orders) {
    const isin = token(order.isin);
    if (isin) schemes.add(isin);
    else unknown += 1;
  }
  return schemes.size + unknown;
}

/** Newest first. Rows without a parseable date sort last and are ignored. */
function byDateDescending(
  items: readonly WealthTransactionItem[],
): WealthTransactionItem[] {
  return items
    .map((item) => ({ item, date: parseDate(item.date) }))
    .filter(
      (entry): entry is { item: WealthTransactionItem; date: Date } =>
        entry.date != null,
    )
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .map((entry) => entry.item);
}

/**
 * Consecutive on-time debits, expressed as the day span they cover.
 *
 * Walking newest-first, a settled debit extends the run and a failed one ends
 * it. A debit still in flight neither counts nor breaks the run — it has not
 * failed yet, and counting it would claim a streak the bank has not confirmed.
 *
 * The span is measured in days rather than debit count so weekly and monthly
 * SIPs read sensibly: three monthly debits is a streak of about sixty days, not
 * a streak of three.
 */
export function resolveStreakDays(
  transactions: readonly WealthTransactionItem[] | undefined,
  now: Date = new Date(),
): number | null {
  const ordered = byDateDescending(inboundTransactions(transactions));

  let oldestInRun: Date | null = null;
  for (const item of ordered) {
    const status = token(item.status);
    if (IN_FLIGHT_STATUSES.has(status)) continue;
    if (!SETTLED_STATUSES.has(status)) break;
    oldestInRun = parseDate(item.date);
  }

  if (!oldestInRun) return null;
  return Math.max(1, daysBetween(oldestInRun, now) + 1);
}

/** The most recent settled debit, optionally scoped to one order. */
function latestSettledDebit(
  transactions: readonly WealthTransactionItem[] | undefined,
  orderId?: string,
): Date | null {
  const scoped = inboundTransactions(transactions).filter((item) => {
    if (!SETTLED_STATUSES.has(token(item.status))) return false;
    if (!orderId) return true;
    return token(item.investmentOrderId) === token(orderId);
  });
  return parseDate(byDateDescending(scoped)[0]?.date);
}

function advanceByFrequency(from: Date, frequency: string): Date {
  const next = new Date(from);
  switch (token(frequency)) {
    case 'weekly':
      next.setDate(next.getDate() + 7);
      return next;
    case 'fortnightly':
      next.setDate(next.getDate() + 14);
      return next;
    case 'monthly': {
      const day = next.getDate();
      next.setMonth(next.getMonth() + 1);
      // A 31st that the next month does not have rolls forward on its own; pull
      // it back so a monthly SIP never skips a month entirely.
      if (next.getDate() !== day) next.setDate(0);
      return next;
    }
    case 'quarterly': {
      const day = next.getDate();
      next.setMonth(next.getMonth() + 3);
      if (next.getDate() !== day) next.setDate(0);
      return next;
    }
    default:
      next.setDate(next.getDate() + 1);
      return next;
  }
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

export function formatDayLabel(date: Date, now: Date = new Date()): string {
  const offset = daysBetween(now, date);
  if (offset <= 0) return 'today';
  if (offset === 1) return 'tomorrow';
  if (offset < 7) return WEEKDAYS[date.getDay()];
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

/** `9 AM`, or `9:30 AM` when the debit hour is not on the hour. */
export function formatTimeLabel(date: Date): string {
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const suffix = hours >= 12 ? 'PM' : 'AM';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return minutes === 0
    ? `${hour12} ${suffix}`
    : `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

interface NextDebit {
  amount: number;
  when: DebitWhen | null;
}

/** How far a lapsed cadence will be rolled before we admit we don't know. */
const MAX_CADENCE_ROLLS = 400;

/** The clock the order debits against, when its `createdAt` carries one. */
function debitHour(order: OrderFacts): Date | null {
  return hasTimeComponent(order.createdAt) ? parseDate(order.createdAt) : null;
}

/** A candidate date, set to the hour the order actually debits at. */
function atDebitHour(date: Date, hour: Date | null): Date {
  const stamped = new Date(date);
  if (hour) stamped.setHours(hour.getHours(), hour.getMinutes(), 0, 0);
  else stamped.setHours(23, 59, 59, 999);
  return stamped;
}

/**
 * When the next instalment lands, and how much leaves the bank.
 *
 * The amount is the sum of every active SIP, so it matches what the account
 * will actually see. The date is each order's last settled debit advanced by
 * its own cadence, and the soonest of those wins — the debit the user meets
 * next is the one worth naming. The hour comes from that same order's
 * `createdAt`, which is the time of day the provider debits against.
 *
 * Rolling forward compares the whole instant, not the date. A daily SIP whose
 * last settled debit was yesterday would otherwise name today at nine in the
 * morning while it is already gone eleven — a debit the user has in fact
 * already had. When the order carries no hour, the day is only skipped once it
 * is fully over, because a debit could still land at any point in it.
 */
export function resolveNextDebit(
  orders: readonly OrderFacts[],
  transactions: readonly WealthTransactionItem[] | undefined,
  now: Date = new Date(),
): NextDebit | null {
  const debiting = debitingOrders(orders);
  if (!debiting.length) return null;

  const amount = debiting.reduce(
    (total, order) => total + (order.sipAmount || 0),
    0,
  );

  let soonest: { at: Date; order: OrderFacts } | null = null;
  for (const order of debiting) {
    const last =
      latestSettledDebit(transactions, order.id) ??
      latestSettledDebit(transactions);
    if (!last) continue;

    const hour = debitHour(order);
    let candidate = advanceByFrequency(last, order.frequency);
    let rolls = 0;
    while (atDebitHour(candidate, hour) <= now) {
      if (rolls >= MAX_CADENCE_ROLLS) break;
      candidate = advanceByFrequency(candidate, order.frequency);
      rolls += 1;
    }
    // A cadence that could not be rolled into the future inside the cap has
    // lapsed so far that any date we named would be a guess.
    if (atDebitHour(candidate, hour) <= now) continue;

    const at = atDebitHour(candidate, hour);
    if (!soonest || at < soonest.at) soonest = { at, order };
  }

  if (!soonest) return { amount, when: null };

  const hour = debitHour(soonest.order);
  return {
    amount,
    when: {
      dayLabel: formatDayLabel(soonest.at, now),
      timeLabel: hour ? formatTimeLabel(hour) : null,
    },
  };
}

/** Total of every redemption the provider has taken but not yet settled. */
export function resolveSettlingAmount(
  transactions: readonly WealthTransactionItem[] | undefined,
): number | null {
  const inFlight = (transactions ?? []).filter(
    (item) =>
      token(item.type) === 'withdrawal' &&
      IN_FLIGHT_STATUSES.has(token(item.status)),
  );
  if (!inFlight.length) return null;
  return inFlight.reduce((total, item) => total + (item.amount || 0), 0);
}

/**
 * Debited, not yet allotted.
 *
 * Both halves are required. A debit in flight on its own is routine once units
 * exist — the portfolio still has a real value to show. It is only when nothing
 * has been allotted at all that a figure would be a lie, and that is the window
 * where `₹0` reads as a failed payment rather than as an empty portfolio.
 */
export function isAwaitingAllotment(
  summary: PortfolioSummaryResponse | undefined,
  transactions: readonly WealthTransactionItem[] | undefined,
): boolean {
  if (!summary || !transactions) return false;
  if (summary.currentMarketValue !== 0) return false;
  return inboundTransactions(transactions).some((item) =>
    IN_FLIGHT_STATUSES.has(token(item.status)),
  );
}

function resolveRow(input: TotalValueInput, now: Date): ContextRow | null {
  const { orders, summaryFailed, transactions } = input;

  if (summaryFailed) return { kind: 'failed' };

  const settling = resolveSettlingAmount(transactions);
  if (settling != null) return { kind: 'settling', amount: settling };

  const paused = orders.find((order) => token(order.status) === 'order_paused');
  if (paused) return { kind: 'paused', sipId: paused.id };

  const nextDebit = resolveNextDebit(orders, transactions, now);
  if (!nextDebit) return null;

  // Counted off the debiting orders' schemes, so the figure is attributed to
  // the same thing it was summed from. Two orders into one fund is one fund.
  const fundCount = countFunds(debitingOrders(orders));
  if (fundCount > 1) {
    return {
      kind: 'multiFund',
      fundCount,
      amount: nextDebit.amount,
      when: nextDebit.when,
    };
  }

  return { kind: 'nextDebit', amount: nextDebit.amount, when: nextDebit.when };
}

export function buildTotalValueModel(input: TotalValueInput): TotalValueModel {
  const now = input.now ?? new Date();
  const { summary, summaryFailed, transactions } = input;

  const row = resolveRow(input, now);
  const streakDays = resolveStreakDays(transactions, now);

  if (summaryFailed || !summary) {
    return {
      hero: { kind: 'unknown' },
      invested: null,
      returns: { kind: 'unknown' },
      streakDays,
      row,
    };
  }

  if (isAwaitingAllotment(summary, transactions)) {
    return {
      hero: { kind: 'updating' },
      invested: summary.totalInvestedAmount,
      returns: { kind: 'updating' },
      streakDays,
      row,
    };
  }

  return {
    hero: { kind: 'amount', value: summary.currentMarketValue },
    invested: summary.totalInvestedAmount,
    returns: {
      kind: 'figures',
      amount: summary.returnsAndLoss,
      percent: summary.returnsAndLossPercentage,
    },
    streakDays,
    row,
  };
}
