import type {
  InvestmentOrderListItem,
  WealthHolding,
} from '@/api/types/wealth/portfolio.types';
import type { WealthTransactionItem } from '@/api/types/wealth/transaction.types';
import { FD_BENCHMARK, formatRatePercent } from '@/lib/wealth/benchmarks';
import type { FundAnnualReturn } from '@/lib/wealth/fund-returns';
import { resolveAccumulatedValue } from '@/lib/wealth/sip-accumulated-value';

/**
 * Everything the Activity screen shows, derived and nothing else.
 *
 * Kept free of React and of the query layer so the two things most likely to be
 * wrong — which order lands in which tab, and what the monthly total adds up to
 * — can be read in one file and exercised without mounting a screen.
 */

/** The three buckets the status tabs select between. */
export type ActivityStatusKey = 'active' | 'paused' | 'cancelled';

export const ACTIVITY_STATUS_KEYS: readonly ActivityStatusKey[] = [
  'active',
  'paused',
  'cancelled',
];

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatusKey, string> = {
  active: 'Active',
  paused: 'Paused',
  cancelled: 'Cancelled',
};

/**
 * Bucket membership, stated as literal statuses.
 *
 * Deliberately not `isActiveSipStatus`: that helper answers "not pending and
 * not terminal", which is true of `order_paused` as well — reusing it would
 * have put every paused SIP in the Active tab and left Paused permanently at
 * zero.
 */
const ACTIVE_STATUSES = new Set(['order_placed', 'order_active']);
const PAUSED_STATUSES = new Set(['order_paused']);
const CANCELLED_STATUSES = new Set(['order_cancelled']);

/*
 * Everything else — the five setup statuses and `order_failed` — is unfinished
 * business rather than browsable history, and belongs to none of the three
 * buckets. Those orders are surfaced above the tabs, and membership is decided
 * by `isSetupIncompleteSipStatus` rather than restated here: two lists of the
 * same statuses drift, and a drifted one silently strands an order in neither
 * place.
 */

/** The two cadences the backend actually issues (`WealthFrequency`). */
export type ActivityCadence = 'daily' | 'monthly';

export const ACTIVITY_CADENCES: readonly ActivityCadence[] = [
  'daily',
  'monthly',
];

const CADENCE_LABEL: Record<ActivityCadence, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
};

/** Suffix on a group's total, e.g. `₹350/day total`. */
const CADENCE_TOTAL_SUFFIX: Record<ActivityCadence, string> = {
  daily: '/day total',
  monthly: '/mo',
};

/**
 * Days a daily SIP is assumed to debit in a month.
 *
 * A stand-in, not a calendar: debits skip non-business days and the count
 * varies by month, so every figure derived from this is labelled `≈`. Using a
 * real month length would make the total look exact when it is not.
 */
export const ASSUMED_DEBITS_PER_MONTH = 30;

export function normalizeToken(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

export function rupees(value: number): string {
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

export function activityStatusOf(
  status: string | null | undefined,
): ActivityStatusKey | null {
  const value = normalizeToken(status);
  if (ACTIVE_STATUSES.has(value)) return 'active';
  if (PAUSED_STATUSES.has(value)) return 'paused';
  if (CANCELLED_STATUSES.has(value)) return 'cancelled';
  return null;
}

/** Cadence bucket, or null when the backend sends a frequency we don't group. */
export function activityCadenceOf(
  frequency: string | null | undefined,
): ActivityCadence | null {
  const value = normalizeToken(frequency);
  if (value === 'daily') return 'daily';
  if (value === 'monthly') return 'monthly';
  return null;
}

export interface ActivityReturnsLine {
  /** e.g. `≈16.9% p.a.` */
  rateText: string;
  /** e.g. `ahead of FD (7%)` or `vs FD (7%)`. */
  comparisonText: string;
  /** True when the fund publishes no figure and the house rate stood in. */
  indicative: boolean;
}

/**
 * The `≈16.9% p.a. · ahead of FD (7%)` line under a SIP.
 *
 * The rate is the fund's own published trailing figure when it has one. When it
 * does not, `resolveFundAnnualReturn` falls back to the house assumption, and
 * the line has to say so — presenting a generic 14% as this fund's record is
 * the one thing this line must never do. `ahead of FD` is claimed only when the
 * figure genuinely clears the FD benchmark.
 */
export function buildReturnsLine(
  annual: FundAnnualReturn,
): ActivityReturnsLine {
  const beatsFd = annual.rate > FD_BENCHMARK.rate;
  return {
    rateText: `≈${formatRatePercent(annual.rate)} p.a.`,
    comparisonText: `${beatsFd ? 'ahead of' : 'vs'} FD (${formatRatePercent(
      FD_BENCHMARK.rate,
    )})`,
    indicative: annual.source === 'assumed',
  };
}

/**
 * One order's own money, as the backend accounts for it.
 *
 * Structural on purpose — the model stays free of the query layer, so the
 * arithmetic below can be read and exercised without a react-query cache.
 */
export interface ActivityOrderMoney {
  invested: number | null;
  current: number | null;
  gainAmount: number | null;
  gainPercent: number | null;
}

export interface ActivitySipItem {
  id: string;
  name: string;
  isin: string | null;
  status: string;
  statusKey: ActivityStatusKey | null;
  cadence: ActivityCadence | null;
  /** e.g. `DAILY`. Empty when the backend sends a frequency we can't name. */
  cadenceLabel: string;
  sipAmount: number;
  /** e.g. `Daily ₹150`. */
  instalmentText: string;
  /**
   * Everything this order has put in, not one instalment. Null until it has
   * been debited, or while the per-order read that knows the total is still in
   * flight and no fallback can answer.
   */
  investedValue: number | null;
  /** What this order's own units are worth now. */
  currentValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  /** The goal chip label, verbatim. Null when the order carries no goal. */
  goal: string | null;
}

export interface ActivityCadenceGroup {
  cadence: ActivityCadence;
  /** e.g. `Daily`. */
  label: string;
  items: ActivitySipItem[];
  /** e.g. `₹350/day total`. */
  totalText: string;
}

export interface ActivityMonthlySavings {
  dailyPerDay: number;
  /** `dailyPerDay × ASSUMED_DEBITS_PER_MONTH` — approximate by construction. */
  dailyPerMonth: number;
  monthlyPerMonth: number;
  /** How many monthly SIPs make up `monthlyPerMonth`. */
  monthlyCount: number;
  total: number;
  /** True when a daily SIP is running, i.e. the `/day` hero means something. */
  hasDaily: boolean;
}

/**
 * `Invested ₹25,000 · growth +₹580`.
 *
 * The growth clause is printed only on a gain. A loss is still reported — by
 * the percentage pill beside the hero — but repeating it as `growth −₹580` in a
 * line whose own label says *growth* reads as a contradiction.
 */
export interface ActivityTotalValue {
  total: number | null;
  invested: number | null;
  growthAmount: number | null;
  growthPercent: number | null;
  /** Whether the `· growth +₹X` clause is shown at all. */
  showGrowthAmount: boolean;
}

export function buildTotalValue(summary: {
  currentMarketValue?: number | null;
  totalInvestedAmount?: number | null;
  returnsAndLoss?: number | null;
  returnsAndLossPercentage?: number | null;
}): ActivityTotalValue {
  const total = numberOrNull(summary.currentMarketValue);
  const invested = numberOrNull(summary.totalInvestedAmount);
  const growthAmount = numberOrNull(summary.returnsAndLoss);
  const growthPercent = numberOrNull(summary.returnsAndLossPercentage);

  return {
    total,
    invested,
    growthAmount,
    growthPercent,
    showGrowthAmount:
      growthAmount != null && growthPercent != null && growthPercent > 0,
  };
}

function numberOrNull(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Every order the Activity screen knows about, already joined to its money.
 *
 * `money` is the authority — `GET /wealth/investment-order/:id` accounts for
 * each order separately, which is the only figure that answers "how much has
 * *this* SIP put in". The other two sources are fallbacks for the window before
 * those per-order reads land, and each has a way of lying:
 *
 *   - the transactions list is one page deep, so summing it understates any
 *     order older than that page;
 *   - a holding is keyed by ISIN, so when several orders feed one fund its
 *     figures belong to all of them at once. It is used only when this order is
 *     the sole one on its fund, where the two are the same number.
 *
 * Cancelled orders are kept rather than dropped — unlike the Invest dashboard,
 * this screen has a tab whose whole job is to show them.
 */
export function buildActivitySipItems(
  orders: readonly InvestmentOrderListItem[],
  holdings: readonly WealthHolding[],
  transactions: readonly WealthTransactionItem[] = [],
  money: Readonly<Record<string, ActivityOrderMoney>> = {},
): ActivitySipItem[] {
  const holdingsByIsin = new Map(
    holdings.map((holding) => [normalizeToken(holding.isin), holding]),
  );

  const ordersPerIsin = new Map<string, number>();
  for (const order of orders) {
    const isin = normalizeToken(order.isin);
    if (!isin) continue;
    ordersPerIsin.set(isin, (ordersPerIsin.get(isin) ?? 0) + 1);
  }

  return orders
    .filter((order) => Boolean(normalizeToken(order.id)))
    .map((order) => {
      const status = normalizeToken(order.status);
      const isin = normalizeToken(order.isin);
      const holding = isin ? holdingsByIsin.get(isin) : undefined;
      const orderMoney = money[order.id];
      const soleOrderOnFund = Boolean(isin) && ordersPerIsin.get(isin) === 1;

      const investedValue =
        orderMoney?.invested ??
        resolveAccumulatedValue(transactions, order.id) ??
        (soleOrderOnFund ? (holding?.investedAmount ?? null) : null);
      const currentValue =
        orderMoney?.current ??
        (soleOrderOnFund ? (holding?.currentMarketValue ?? null) : null);

      // Derived from whichever pair survived, so the percentage can never
      // describe a different pair of figures than the two printed beside it.
      const gainAmount =
        investedValue == null || currentValue == null
          ? null
          : currentValue - investedValue;
      const gainPercentage =
        gainAmount == null || !investedValue
          ? null
          : (gainAmount / investedValue) * 100;
      const cadence = activityCadenceOf(order.frequency);

      return {
        id: order.id,
        name: order.fundName || holding?.schemeName || 'Your SIP',
        isin: order.isin ?? null,
        status,
        statusKey: activityStatusOf(status),
        cadence,
        cadenceLabel: cadence ? CADENCE_LABEL[cadence].toUpperCase() : '',
        sipAmount: order.sipAmount,
        instalmentText: cadence
          ? `${CADENCE_LABEL[cadence]} ${rupees(order.sipAmount)}`
          : rupees(order.sipAmount),
        investedValue,
        currentValue,
        gainAmount,
        gainPercentage,
        goal: order.goal?.trim() || null,
      };
    });
}

/** The items in one status tab, split into its cadence sections. */
export function groupByCadence(
  items: readonly ActivitySipItem[],
): ActivityCadenceGroup[] {
  return ACTIVITY_CADENCES.map((cadence) => {
    const groupItems = items.filter((item) => item.cadence === cadence);
    const total = groupItems.reduce((sum, item) => sum + item.sipAmount, 0);
    return {
      cadence,
      label: CADENCE_LABEL[cadence],
      items: groupItems,
      totalText: `${rupees(total)}${CADENCE_TOTAL_SUFFIX[cadence]}`,
    };
  }).filter((group) => group.items.length > 0);
}

/**
 * Orders whose frequency the backend sent as something other than daily or
 * monthly. They would otherwise vanish between the two groups, so they are
 * listed under their own heading rather than silently dropped.
 */
export function ungroupedItems(
  items: readonly ActivitySipItem[],
): ActivitySipItem[] {
  return items.filter((item) => item.cadence == null);
}

/**
 * The monthly-savings card's arithmetic.
 *
 * Built from the *active* bucket alone: a paused SIP debits nothing this month,
 * and counting it would tell the user they are saving money they are not.
 */
export function buildMonthlySavings(
  activeItems: readonly ActivitySipItem[],
): ActivityMonthlySavings {
  const daily = activeItems.filter((item) => item.cadence === 'daily');
  const monthly = activeItems.filter((item) => item.cadence === 'monthly');

  const dailyPerDay = daily.reduce((sum, item) => sum + item.sipAmount, 0);
  const monthlyPerMonth = monthly.reduce(
    (sum, item) => sum + item.sipAmount,
    0,
  );
  const dailyPerMonth = dailyPerDay * ASSUMED_DEBITS_PER_MONTH;

  return {
    dailyPerDay,
    dailyPerMonth,
    monthlyPerMonth,
    monthlyCount: monthly.length,
    total: dailyPerMonth + monthlyPerMonth,
    hasDaily: daily.length > 0,
  };
}

/** Per-tab counts, so a tab can state its size before it is opened. */
export function countByStatus(
  items: readonly ActivitySipItem[],
): Record<ActivityStatusKey, number> {
  return {
    active: items.filter((item) => item.statusKey === 'active').length,
    paused: items.filter((item) => item.statusKey === 'paused').length,
    cancelled: items.filter((item) => item.statusKey === 'cancelled').length,
  };
}

/** Empty-state copy, matched to why the tab is empty rather than one wording. */
export const ACTIVITY_EMPTY_COPY: Record<
  ActivityStatusKey,
  { title: string; description: string }
> = {
  active: {
    title: 'No active SIPs',
    description: 'Start one and it will show up here with its daily progress.',
  },
  paused: {
    title: 'Nothing paused',
    description: 'SIPs you pause will wait here until you resume them.',
  },
  cancelled: {
    title: 'Nothing cancelled',
    description: 'SIPs you cancel will be listed here for your records.',
  },
};
