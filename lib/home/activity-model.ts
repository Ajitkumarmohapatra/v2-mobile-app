import type { FundDetailsResponse } from '@/api/types/wealth/fund.types';
import type {
  InvestmentOrderListItem,
  PendingPayment,
  PortfolioSummaryResponse,
} from '@/api/types/wealth/portfolio.types';
import {
  findFundByIsin,
  orderDisplayName,
} from '@/lib/wealth/fund-display-name';
import {
  growDate,
  growMoney,
  orderValue,
} from '@/lib/wealth/grow-dashboard-model';
import {
  isLiveSipStatus,
  isTerminalSipStatus,
} from '@/lib/wealth/sip-order-status';

/**
 * How an order is paid in, as the list screen groups it.
 *
 * `one_time` is not a frequency the backend sends — a lumpsum carries
 * `systematic: false` and whatever frequency string the create flow happened to
 * post — so it is resolved from `systematic`, not from `frequency`.
 */
export type ActivityCadence = 'daily' | 'monthly' | 'one_time';

export const ACTIVITY_CADENCES: readonly ActivityCadence[] = [
  'daily',
  'monthly',
  'one_time',
];

export const CADENCE_LABEL: Record<ActivityCadence, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  one_time: 'One-time',
};

export type ActivityKindFilter = 'all' | ActivityCadence;

export type ActivityStatusFilter = string;

export interface ActivityStatusOption {
  key: ActivityStatusFilter;
  label: string;
}

export type ActivitySort = 'recent' | 'value' | 'amount';

export const ACTIVITY_SORTS: readonly { key: ActivitySort; label: string }[] = [
  { key: 'recent', label: 'Newest first' },
  { key: 'value', label: 'Largest value' },
  { key: 'amount', label: 'Largest instalment' },
];

/**
 * The backend's word for where an order is: `orderState` as core-server sends
 * it (`needs_you`, `under_review`, `stopped`, `getting_invested`, `active`),
 * or, for an order the backend gives no state, its raw `status` token. The
 * app does not re-derive or rename these — the label on the card is the
 * token with its underscores turned into spaces.
 */
export type ActivityCardStatus = string;

const COLLECTING_STATES = new Set(['active', 'getting_invested']);
const ATTENTION_STATES = new Set(['needs_you', 'under_review']);

export type ActivityDatebox =
  | { kind: 'next'; day: string; month: string }
  | { kind: 'flat'; lines: [string, string]; bad: boolean };

export type ActivityCardBody =
  | { kind: 'wait'; firstPaymentText: string | null }
  | { kind: 'nums'; investedText: string; currentText: string };

export type ActivityCardFoot =
  | { kind: 'moving'; text: string }
  | { kind: 'gain'; text: string; tone: 'up' | 'down' }
  | null;

export interface ActivityCard {
  id: string;
  name: string;
  displayName: string;
  cadence: ActivityCadence | null;
  status: ActivityCardStatus;
  statusLabel: string;
  collecting: boolean;
  fundHouse: string | null;
  metaPrefix: string;
  amountText: string;
  datebox: ActivityDatebox;
  body: ActivityCardBody;
  foot: ActivityCardFoot;
  placedAt: number;
  sortValue: number;
  sortAmount: number;
}

export interface ActivityOverview {
  /** Something has been allotted or is on its way: draw the ledger, not "all set". */
  hasMoney: boolean;
  totalValueText: string;
  investedText: string;
  returns: {
    text: string;
    pctText: string;
    tone: 'up' | 'down' | 'flat';
  } | null;
  firstDueText: string | null;
  perDayText: string | null;
  perMonthOwnText: string | null;
  perMonthTotalText: string | null;
  moving: { amountText: string; orderCount: number } | null;
}

export const ASSUMED_DEBITS_PER_MONTH = 30.4;

/** Allotments before a gain line is worth printing under a card. */
const GAIN_MIN_ALLOTMENTS = 20;
const GAIN_MIN_DAYS = 20;

export function normalizeToken(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function signedMoney(value: number): string {
  return `${value < 0 ? '−' : '+'}${growMoney(Math.abs(value))}`;
}

function numberOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * `systematic === false` settles it before the frequency is even read: a
 * lumpsum still carries whatever frequency the create flow posted, so reading
 * that first would file one-time investments under Daily.
 */
export function activityCadenceOf(
  frequency: string | null | undefined,
  systematic: boolean | null | undefined,
): ActivityCadence | null {
  if (systematic === false) return 'one_time';
  const value = normalizeToken(frequency);
  if (value === 'daily') return 'daily';
  if (value === 'monthly') return 'monthly';
  return null;
}

export function isSetupOrder(order: InvestmentOrderListItem): boolean {
  const status = normalizeToken(order.status);
  return !isLiveSipStatus(status) && !isTerminalSipStatus(status);
}

/**
 * `orderState` when the backend sent one; the raw status otherwise. A status
 * the app does not recognise still lands here as its own token rather than
 * being dropped — unknown is not the same claim as absent.
 */
function cardStatusOf(order: InvestmentOrderListItem): string | null {
  const state = normalizeToken(order.orderState);
  if (state) return state;
  const status = normalizeToken(order.status);
  return status || null;
}

export function humanizeStatus(token: string): string {
  const words = token
    .replace(/^order_/, '')
    .split('_')
    .filter(Boolean);
  if (words.length === 0) return '';
  return words
    .map((word, index) =>
      index === 0 ? word.charAt(0).toUpperCase() + word.slice(1) : word,
    )
    .join(' ');
}

function placedOn(order: InvestmentOrderListItem): string | null {
  return order.startDate ?? order.createdAt ?? null;
}

function dateParts(
  value: string | null | undefined,
): { day: string; month: string } | null {
  const label = growDate(value);
  if (!label) return null;
  const [day, ...rest] = label.split(' ');
  return { day, month: rest.join(' ') };
}

function dateboxOf(
  order: InvestmentOrderListItem,
  status: string,
  label: string,
): ActivityDatebox {
  if (COLLECTING_STATES.has(status) && order.systematic !== false) {
    const next = dateParts(order.nextInstallmentDate);
    if (next) return { kind: 'next', ...next };
  }
  if (status === 'stopped')
    return {
      kind: 'flat',
      lines: ['Stopped', growDate(order.cancellation?.at) ?? ''],
      bad: false,
    };
  if (COLLECTING_STATES.has(status))
    return { kind: 'flat', lines: ['No next', 'debit'], bad: false };
  const [first, ...rest] = label.split(' ');
  return {
    kind: 'flat',
    lines: [first, rest.join(' ')],
    bad: ATTENTION_STATES.has(status),
  };
}

export function pendingByOrder(
  pending: readonly PendingPayment[] | undefined,
): ReadonlyMap<string, PendingPayment[]> {
  const map = new Map<string, PendingPayment[]>();
  for (const payment of pending ?? []) {
    if (!payment.investmentOrderId) continue;
    const list = map.get(payment.investmentOrderId) ?? [];
    list.push(payment);
    map.set(payment.investmentOrderId, list);
  }
  return map;
}

function earliestExpected(
  order: InvestmentOrderListItem,
  pending: readonly PendingPayment[] | undefined,
): string | null {
  const dates = (pending ?? [])
    .map((payment) => payment.expectedAllotmentAt)
    .filter((date): date is string => !!date)
    .sort();
  return dates[0] ?? order.earliestExpectedAllotmentAt ?? null;
}

function daysSince(
  value: string | null | undefined,
  now: number,
): number | null {
  if (!value) return null;
  const at = new Date(value).getTime();
  if (Number.isNaN(at)) return null;
  return Math.floor((now - at) / 86_400_000);
}

/**
 * Whether a gain line means anything yet. A day-old folio moves by paise and
 * the line would read as noise; the artboard waits for twenty allotments, and
 * a backend that does not count them is read by the age of the first one.
 */
function hasEnoughHistory(
  order: InvestmentOrderListItem,
  now: number,
): boolean {
  if (order.allottedCount !== undefined)
    return order.allottedCount >= GAIN_MIN_ALLOTMENTS;
  const age = daysSince(order.firstAllotmentAt, now);
  return age !== null && age >= GAIN_MIN_DAYS;
}

function investedIncludingPending(
  order: InvestmentOrderListItem,
): number | null {
  const invested = numberOrNull(order.investedAmount);
  const pending = order.pendingAmount ?? 0;
  if (invested === null) return pending > 0 ? pending : null;
  return invested + (order.valueIncludesPending ? 0 : pending);
}

function investmentDateLabel(
  awaitingFirstPayment: boolean,
  cadence: ActivityCadence | null,
  hasInvestment: boolean,
): string {
  if (awaitingFirstPayment) return 'Starts';
  if (cadence !== 'one_time') return 'Started';
  // A one-time order is only invested once money has moved.
  return hasInvestment ? 'Invested' : 'Placed';
}

export function buildActivityCard(
  order: InvestmentOrderListItem,
  options: {
    funds?: readonly FundDetailsResponse[];
    pending?: readonly PendingPayment[];
    now: number;
  },
): ActivityCard | null {
  if (!normalizeToken(order.id)) return null;
  const status = cardStatusOf(order);
  if (!status) return null;
  // What the backend says needs the user is handled above the list, by the
  // resume cards; a dead order in that state has nothing to resume and is
  // not listed at all.
  if (status === 'needs_you') return null;
  const statusLabel = humanizeStatus(status);
  const collecting = COLLECTING_STATES.has(status);
  const cadence = activityCadenceOf(order.frequency, order.systematic);
  const name =
    order.fundName || (cadence === 'one_time' ? 'Your investment' : 'Your SIP');
  const fund = findFundByIsin(options.funds, order.isin);
  const moving = order.pendingAmount ?? 0;
  const invested = numberOrNull(order.investedAmount);
  const investedWithMoving = investedIncludingPending(order);
  const current = orderValue(order);
  const awaitingFirstPayment =
    status === 'getting_invested' && moving === 0 && invested === null;

  const placed = growDate(placedOn(order));
  const started = investmentDateLabel(
    awaitingFirstPayment,
    cadence,
    invested !== null || moving > 0,
  );
  const kindWord = cadence ? CADENCE_LABEL[cadence] : 'SIP';
  const metaPrefix = `${placed ? `${started} ${placed} · ` : ''}${kindWord} · `;

  const body: ActivityCardBody = awaitingFirstPayment
    ? {
        kind: 'wait',
        firstPaymentText: growDate(
          order.nextInstallmentDate ?? placedOn(order),
        ),
      }
    : {
        kind: 'nums',
        investedText:
          investedWithMoving === null ? '—' : growMoney(investedWithMoving),
        currentText: current === null ? '—' : growMoney(current),
      };

  let foot: ActivityCardFoot = null;
  if (moving > 0) {
    const by = growDate(earliestExpected(order, options.pending));
    foot = {
      kind: 'moving',
      text: `${growMoney(moving)} getting invested${by ? ` · by ${by}` : ''}`,
    };
  } else if (
    investedWithMoving !== null &&
    investedWithMoving > 0 &&
    current !== null &&
    hasEnoughHistory(order, options.now)
  ) {
    const gain = current - investedWithMoving;
    const pct = Math.abs((gain / investedWithMoving) * 100).toFixed(2);
    foot = {
      kind: 'gain',
      text: `${signedMoney(gain)} · ${pct}% so far`,
      tone: gain >= 0 ? 'up' : 'down',
    };
  }

  const placedMs = new Date(placedOn(order) ?? 0).getTime();

  return {
    id: order.id,
    name,
    displayName: orderDisplayName(order, options.funds, name),
    cadence,
    status,
    statusLabel,
    collecting,
    fundHouse: fund?.fundName?.trim() || order.fundName?.trim() || null,
    metaPrefix,
    amountText: growMoney(order.sipAmount),
    datebox: dateboxOf(order, status, statusLabel),
    body,
    foot,
    placedAt: Number.isNaN(placedMs) ? 0 : placedMs,
    sortValue: current ?? 0,
    sortAmount: order.sipAmount,
  };
}

export function buildActivityCards(
  orders: readonly InvestmentOrderListItem[],
  options: {
    funds?: readonly FundDetailsResponse[];
    pending?: readonly PendingPayment[];
    now?: number;
  } = {},
): ActivityCard[] {
  const byOrder = pendingByOrder(options.pending);
  const now = options.now ?? Date.now();
  const cards: ActivityCard[] = [];
  for (const order of orders) {
    const card = buildActivityCard(order, {
      funds: options.funds,
      pending: byOrder.get(order.id),
      now,
    });
    if (card) cards.push(card);
  }
  return cards;
}

/**
 * The card at the top: the portfolio's ledger, what leaves the bank on a
 * schedule, and how much of the value is still in transit.
 *
 * Totals come from the summary, never from adding the cards up: the summary
 * is what the dashboard shows, and two screens disagreeing by a rupee is a
 * support ticket.
 */
export function buildActivityOverview(
  summary: PortfolioSummaryResponse | undefined,
  orders: readonly InvestmentOrderListItem[],
  cards: readonly ActivityCard[],
): ActivityOverview {
  const invested = numberOrNull(summary?.totalInvestedAmount);
  const value = numberOrNull(summary?.currentMarketValue);
  const gain = numberOrNull(summary?.returnsAndLoss);
  const pct = numberOrNull(summary?.returnsAndLossPercentage);
  const movingAmount = numberOrNull(summary?.pendingInvestmentAmount) ?? 0;
  const hasMoney = (invested ?? 0) > 0 || movingAmount > 0;

  const collecting = new Set(
    cards.filter((card) => card.collecting).map((card) => card.id),
  );
  let perDay = 0;
  let perMonthOwn = 0;
  for (const order of orders) {
    if (!collecting.has(order.id)) continue;
    const cadence = activityCadenceOf(order.frequency, order.systematic);
    if (cadence === 'daily') perDay += order.sipAmount;
    if (cadence === 'monthly') perMonthOwn += order.sipAmount;
  }
  // The combined figure is the only one that should ever be added up. The two
  // rates are shown as rates so they do not read as two separate pots.
  const perMonth = perMonthOwn + perDay * ASSUMED_DEBITS_PER_MONTH;

  const awaitingFirstPaymentIds = new Set(
    cards
      .filter((card) => card.collecting && card.body.kind === 'wait')
      .map((card) => card.id),
  );
  const firstDue = orders
    .filter((order) => awaitingFirstPaymentIds.has(order.id))
    .map((order) => order.nextInstallmentDate ?? placedOn(order))
    .filter((date): date is string => !!date)
    .sort()[0];

  const movingOrders = orders.filter(
    (order) => (order.pendingAmount ?? 0) > 0,
  ).length;

  return {
    hasMoney,
    totalValueText: growMoney(value ?? 0),
    investedText: growMoney(invested ?? 0),
    returns:
      gain === null || pct === null
        ? null
        : {
            text: signedMoney(gain),
            pctText: `${Math.abs(pct).toFixed(2)}%`,
            tone: gain > 0 ? 'up' : gain < 0 ? 'down' : 'flat',
          },
    firstDueText: growDate(firstDue),
    perDayText: perDay > 0 ? growMoney(perDay) : null,
    perMonthOwnText: perMonthOwn > 0 ? growMoney(perMonthOwn) : null,
    perMonthTotalText: perMonth > 0 ? growMoney(perMonth) : null,
    moving:
      movingAmount > 0
        ? { amountText: growMoney(movingAmount), orderCount: movingOrders }
        : null,
  };
}

export function countByKind(
  cards: readonly ActivityCard[],
): Record<ActivityKindFilter, number> {
  const counts: Record<ActivityKindFilter, number> = {
    all: cards.length,
    daily: 0,
    monthly: 0,
    one_time: 0,
  };
  for (const card of cards) if (card.cadence) counts[card.cadence] += 1;
  return counts;
}

/**
 * `All`, then every state the listed orders are in, in the order they first
 * appear — so the sheet never offers a state that would show nothing.
 */
export function statusOptions(
  cards: readonly ActivityCard[],
): ActivityStatusOption[] {
  const seen = new Map<string, string>();
  for (const card of cards)
    if (!seen.has(card.status)) seen.set(card.status, card.statusLabel);
  return [
    { key: 'all', label: 'All' },
    ...Array.from(seen, ([key, label]) => ({ key, label })),
  ];
}

export function filterCards(
  cards: readonly ActivityCard[],
  kind: ActivityKindFilter,
  status: ActivityStatusFilter,
): ActivityCard[] {
  return cards.filter(
    (card) =>
      (kind === 'all' || card.cadence === kind) &&
      (status === 'all' || card.status === status),
  );
}

export function sortCards(
  cards: readonly ActivityCard[],
  sort: ActivitySort,
): ActivityCard[] {
  return [...cards].sort((a, b) => {
    if (sort === 'value') return b.sortValue - a.sortValue;
    if (sort === 'amount') return b.sortAmount - a.sortAmount;
    return b.placedAt - a.placedAt;
  });
}

export function statusFilterLabel(status: ActivityStatusFilter): string {
  return status === 'all' ? 'All' : humanizeStatus(status);
}

export function sortLabel(sort: ActivitySort): string {
  return ACTIVITY_SORTS.find((item) => item.key === sort)?.label ?? '';
}
