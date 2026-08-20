import type {
  InvestmentOrderListItem,
  WealthHolding,
} from '@/api/types/wealth/portfolio.types';
import type { WealthTransactionItem } from '@/api/types/wealth/transaction.types';
import { FD_BENCHMARK, formatRatePercent } from '@/lib/wealth/benchmarks';
import type { FundAnnualReturn } from '@/lib/wealth/fund-returns';
import { resolveAccumulatedValue } from '@/lib/wealth/sip-accumulated-value';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';

/**
 * Everything the Activity screen shows, derived and nothing else.
 *
 * Kept free of React and of the query layer so the two things most likely to be
 * wrong — which order lands in which tab, and what the monthly total adds up to
 * — can be read in one file and exercised without mounting a screen.
 */

/** The statuses the section filter selects between. */
export type ActivityStatusKey = 'active' | 'cancelled' | 'failed';

/**
 * The keys the filter drawer offers — not every key an order can carry.
 *
 * `cancelled` is deliberately absent: `GET /wealth/investment-order` excludes
 * cancelled orders twice over, in the DB query and again after mapping, so the
 * chip could only ever read `Cancelled (0)` and empty the list. The status
 * itself stays classified — a cancelled order reached by deep link still gets
 * its pill — but offering a filter for rows the endpoint will not return is
 * offering a control that cannot work. Restore it when the list returns them.
 */
export const ACTIVITY_STATUS_KEYS: readonly ActivityStatusKey[] = [
  'active',
  'failed',
];

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatusKey, string> = {
  active: 'Active',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

/**
 * The status filter a section is currently narrowed to.
 *
 * `null` is not "no status" — it is every status, which is what the list shows
 * until the user opens the filter. A cancelled SIP is part of the record of
 * this cadence, so hiding it by default would understate what the user started.
 */
export type ActivityStatusFilter = ActivityStatusKey | null;

const CANCELLED_STATUSES = new Set(['order_cancelled']);

/**
 * A SIP that stopped without being cancelled.
 *
 * An order can reach `order_failed` long after it was placed — a purchase plan
 * fails and the nightly reconciliation moves the order — so this is not only a
 * setup outcome. Left unclassified it fell out of `listableItems` entirely, and
 * the user got a failure notification about a SIP that had just disappeared
 * from the one screen that lists their SIPs.
 */
const FAILED_STATUSES = new Set(['order_failed']);

/** The two cadences the backend actually issues (`WealthFrequency`). */
export type ActivityCadence = 'daily' | 'monthly';

/**
 * A tab on the investment list.
 *
 * `other` is not a cadence the backend issues — it is where an order whose
 * frequency this app does not name still gets listed, rather than falling
 * between the two known tabs and disappearing from the user's own record.
 */
export type ActivityCadenceKey = ActivityCadence | 'other';

export const ACTIVITY_CADENCE_KEYS: readonly ActivityCadenceKey[] = [
  'daily',
  'monthly',
  'other',
];

const CADENCE_LABEL: Record<ActivityCadence, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
};

/** Tab wording, e.g. `Daily (3)`. */
const CADENCE_TAB_LABEL: Record<ActivityCadenceKey, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  other: 'Other',
};

/** Section heading above the cards. */
const CADENCE_SECTION_LABEL: Record<ActivityCadenceKey, string> = {
  daily: 'Daily SIP',
  monthly: 'Monthly SIP',
  other: 'Other SIPs',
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
  if (isLiveSipStatus(value)) return 'active';
  if (CANCELLED_STATUSES.has(value)) return 'cancelled';
  if (FAILED_STATUSES.has(value)) return 'failed';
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

/** One cadence tab, with everything its section needs to draw itself. */
export interface ActivityCadenceBucket {
  key: ActivityCadenceKey;
  /** e.g. `Daily`. */
  tabLabel: string;
  /** e.g. `Daily SIP`. */
  sectionLabel: string;
  /** Every listed order of this cadence, active and cancelled alike. */
  items: ActivitySipItem[];
  counts: Record<ActivityStatusKey, number>;
  /**
   * e.g. `₹350/day total`, from the *active* orders alone — a cancelled or
   * failed SIP debits nothing, so counting it would state a commitment that has
   * ended.
   * Null when the cadence has no instalment rhythm to total.
   */
  totalText: string | null;
  /**
   * Whether this section offers the status filter. Only the two real cadences
   * do: `other` is already the leftovers bucket, and narrowing leftovers by
   * status hides orders with nowhere else to appear.
   */
  filterable: boolean;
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
 * this screen has a filter whose whole job is to show them.
 */
export function buildActivitySipItems(
  orders: readonly InvestmentOrderListItem[],
  holdings: readonly WealthHolding[] = [],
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

/**
 * The orders this screen lists at all.
 *
 * A SIP still being set up is not listed here: the needs-attention section
 * above the list already owns it, and printing it twice would read as two
 * orders. A failed one *is* listed — it can fail after placement, long past any
 * setup step, and the record of a SIP that stopped belongs on the screen that
 * holds the record.
 */
function listableItems(items: readonly ActivitySipItem[]): ActivitySipItem[] {
  return items.filter((item) => item.statusKey != null);
}

/** The cadence tabs, in order. Empty tabs are the screen's call to hide. */
export function buildCadenceBuckets(
  items: readonly ActivitySipItem[],
): ActivityCadenceBucket[] {
  const listed = listableItems(items);

  return ACTIVITY_CADENCE_KEYS.map((key) => {
    const bucketItems = listed.filter((item) =>
      key === 'other' ? item.cadence == null : item.cadence === key,
    );
    const activeTotal = bucketItems
      .filter((item) => item.statusKey === 'active')
      .reduce((sum, item) => sum + item.sipAmount, 0);

    return {
      key,
      tabLabel: CADENCE_TAB_LABEL[key],
      sectionLabel: CADENCE_SECTION_LABEL[key],
      items: bucketItems,
      counts: countByStatus(bucketItems),
      totalText:
        key === 'other'
          ? null
          : `${rupees(activeTotal)}${CADENCE_TOTAL_SUFFIX[key]}`,
      filterable: key !== 'other',
    };
  });
}

/** The items a section shows once its status filter is applied. */
export function filterByStatus(
  items: readonly ActivitySipItem[],
  filter: ActivityStatusFilter,
): ActivitySipItem[] {
  if (!filter) return [...items];
  return items.filter((item) => item.statusKey === filter);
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

/** Per-status counts, so the filter can state a bucket's size before opening it. */
export function countByStatus(
  items: readonly ActivitySipItem[],
): Record<ActivityStatusKey, number> {
  return {
    active: items.filter((item) => item.statusKey === 'active').length,
    cancelled: items.filter((item) => item.statusKey === 'cancelled').length,
    failed: items.filter((item) => item.statusKey === 'failed').length,
  };
}

export interface ActivityEmptyCopy {
  title: string;
  description: string;
  /** True when the filter, not the absence of SIPs, is what emptied the list. */
  causedByFilter: boolean;
}

/**
 * Empty-state copy, matched to *why* the section is empty.
 *
 * A section emptied by the filter is a different situation from a section with
 * nothing in it: one is cleared by tapping Reset, the other by starting a SIP.
 * Offering "Start a SIP" to someone who has three cancelled daily SIPs and a
 * Cancelled-only filter on would be answering a question they did not ask.
 */
export function activityEmptyCopy(
  bucket: ActivityCadenceBucket,
  filter: ActivityStatusFilter,
): ActivityEmptyCopy {
  const cadenceWord = bucket.tabLabel.toLowerCase();

  if (filter && bucket.items.length > 0) {
    return {
      title: `No ${ACTIVITY_STATUS_LABEL[filter].toLowerCase()} ${cadenceWord} SIPs`,
      description: `This section has ${bucket.items.length} SIP${
        bucket.items.length === 1 ? '' : 's'
      } under a different status. Clear the filter to see them.`,
      causedByFilter: true,
    };
  }

  if (bucket.key === 'other') {
    return {
      title: 'Nothing here',
      description:
        'SIPs on a schedule other than daily or monthly would be listed here.',
      causedByFilter: false,
    };
  }

  return {
    title: `No ${cadenceWord} SIPs yet`,
    description: `Start a ${cadenceWord} SIP and it will show up here with its progress.`,
    causedByFilter: false,
  };
}
