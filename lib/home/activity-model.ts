import type {
  InvestmentOrderListItem,
  WealthHolding,
} from '@/api/types/wealth/portfolio.types';
import type { WealthTransactionItem } from '@/api/types/wealth/transaction.types';
import { FD_BENCHMARK, formatRatePercent } from '@/lib/wealth/benchmarks';
import type { FundAnnualReturn } from '@/lib/wealth/fund-returns';
import { resolveAccumulatedValue } from '@/lib/wealth/sip-accumulated-value';
import { isLiveSipStatus } from '@/lib/wealth/sip-order-status';

export type ActivityStatusKey = 'active' | 'cancelled' | 'failed';

export const ACTIVITY_STATUS_KEYS: readonly ActivityStatusKey[] = [
  'active',
  'failed',
];

export const ACTIVITY_STATUS_LABEL: Record<ActivityStatusKey, string> = {
  active: 'Active',
  cancelled: 'Cancelled',
  failed: 'Failed',
};

export type ActivityStatusFilter = ActivityStatusKey | null;

const CANCELLED_STATUSES = new Set(['order_cancelled']);

const FAILED_STATUSES = new Set(['order_failed']);

/**
 * How an order is paid in, as the list screen groups it.
 *
 * `one_time` is not a frequency the backend sends — a lumpsum carries
 * `systematic: false` and whatever frequency string the create flow happened to
 * post — so it is resolved from `systematic`, not from `frequency`.
 */
export type ActivityCadence = 'daily' | 'monthly' | 'one_time';

/** `other` is the residual: a systematic order on a schedule this build cannot name. */
export type ActivityCadenceKey = ActivityCadence | 'other';

export const ACTIVITY_CADENCE_KEYS: readonly ActivityCadenceKey[] = [
  'daily',
  'monthly',
  'one_time',
  'other',
];

const CADENCE_LABEL: Record<ActivityCadence, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  one_time: 'One-time',
};

const CADENCE_TAB_LABEL: Record<ActivityCadenceKey, string> = {
  daily: 'Daily',
  monthly: 'Monthly',
  one_time: 'One-time',
  other: 'Other',
};

const CADENCE_SECTION_LABEL: Record<ActivityCadenceKey, string> = {
  daily: 'Daily SIP',
  monthly: 'Monthly SIP',
  one_time: 'One-time investments',
  other: 'Other SIPs',
};

/** Reads after the bucket's live total. A lumpsum has no per-period rate. */
const CADENCE_TOTAL_SUFFIX: Record<ActivityCadence, string> = {
  daily: '/day total',
  monthly: '/mo',
  one_time: ' total',
};

/** Buckets whose items are investments rather than SIPs, for empty-state copy. */
const LUMPSUM_KEYS = new Set<ActivityCadenceKey>(['one_time']);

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

export interface ActivityReturnsLine {
  rateText: string;
  comparisonText: string;
  indicative: boolean;
}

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
  cadenceLabel: string;
  sipAmount: number;
  instalmentText: string;
  investedValue: number | null;
  currentValue: number | null;
  gainAmount: number | null;
  gainPercentage: number | null;
  goal: string | null;
}

export interface ActivityCadenceBucket {
  key: ActivityCadenceKey;
  tabLabel: string;
  sectionLabel: string;
  items: ActivitySipItem[];
  counts: Record<ActivityStatusKey, number>;
  totalText: string | null;
  filterable: boolean;
}

export interface ActivityMonthlySavings {
  dailyPerDay: number;
  dailyPerMonth: number;
  monthlyPerMonth: number;
  monthlyCount: number;
  total: number;
  hasDaily: boolean;
}

export interface ActivityTotalValue {
  total: number | null;
  invested: number | null;
  growthAmount: number | null;
  growthPercent: number | null;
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

      const gainAmount =
        investedValue == null || currentValue == null
          ? null
          : currentValue - investedValue;
      const gainPercentage =
        gainAmount == null || !investedValue
          ? null
          : (gainAmount / investedValue) * 100;
      const cadence = activityCadenceOf(order.frequency, order.systematic);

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

function listableItems(items: readonly ActivitySipItem[]): ActivitySipItem[] {
  return items.filter((item) => item.statusKey != null);
}

export function buildCadenceBuckets(
  items: readonly ActivitySipItem[],
): ActivityCadenceBucket[] {
  const listed = listableItems(items);

  return ACTIVITY_CADENCE_KEYS.map((key) => {
    const bucketItems = listed.filter((item) =>
      key === 'other' ? item.cadence == null : item.cadence === key,
    );
    // Nothing is dropped on the floor: an order whose cadence this build cannot
    // name still lands in `other`, which the screen draws only when it holds
    // something.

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

export function filterByStatus(
  items: readonly ActivitySipItem[],
  filter: ActivityStatusFilter,
): ActivitySipItem[] {
  if (!filter) return [...items];
  return items.filter((item) => item.statusKey === filter);
}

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
  causedByFilter: boolean;
}

export function activityEmptyCopy(
  bucket: ActivityCadenceBucket,
  filter: ActivityStatusFilter,
): ActivityEmptyCopy {
  const cadenceWord = bucket.tabLabel.toLowerCase();
  // A lumpsum is an investment, not a SIP, and the copy has to say so — this
  // tab is the one place a user meets their one-time orders by name.
  const noun = LUMPSUM_KEYS.has(bucket.key) ? 'investment' : 'SIP';

  if (filter && bucket.items.length > 0) {
    return {
      title: `No ${ACTIVITY_STATUS_LABEL[filter].toLowerCase()} ${cadenceWord} ${noun}s`,
      description: `This section has ${bucket.items.length} ${noun}${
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

  if (bucket.key === 'one_time') {
    return {
      title: 'No one-time investments yet',
      description:
        'Invest a lumpsum once and it will show up here with its progress.',
      causedByFilter: false,
    };
  }

  return {
    title: `No ${cadenceWord} SIPs yet`,
    description: `Start a ${cadenceWord} SIP and it will show up here with its progress.`,
    causedByFilter: false,
  };
}
