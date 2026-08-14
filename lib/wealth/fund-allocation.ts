import type { AllocationItem, FundAllocation } from '@/api/types/wealth';

/**
 * How a fund's asset mix is presented, wherever it appears.
 *
 * The mix arrives from two different endpoints in two different shapes:
 * `GET /wealth/funds` sends the real split (equity / fd / gold …), while the
 * curated fact sheet at `/funds/:isin/details` may send an equity-vs-debt pair
 * or omit allocation entirely. Both are funnelled through {@link AllocationSlice}
 * so the donut and the legend never have to know which one they got.
 */
export interface AllocationSlice {
  key: string;
  label: string;
  /** Percentage points, normalised so the slices sum to 100. */
  percent: number;
  color: string;
  /** Which artwork the slice draws with. Always resolves. */
  bucket: HoldingBucket;
}

/**
 * The four marks a slice can be drawn with. `money` is the catch-all: cash,
 * "other", and anything the column invents later are all money-shaped, so they
 * get the rupee glyph rather than a bare swatch.
 */
export type HoldingBucket = 'stocks' | 'fd' | 'gold' | 'money';

/**
 * Bucket per raw type, matched on the squashed key so casing, spacing and
 * punctuation can't break it.
 *
 * The column is free text — the same fund reported `equity` on the fact sheet
 * and `stock` in production, and an unmatched key is what drew the biggest
 * slice of a multi-asset fund as an empty square. Gold is tested before FD so
 * that a sovereign gold bond keeps its own artwork.
 */
const BUCKET_RULES: [RegExp, HoldingBucket][] = [
  [/stock|equit|share/, 'stocks'],
  [/gold|bullion/, 'gold'],
  [/^fd$|deposit|debt|bond|gsec|gilt|treasur/, 'fd'],
];

export function holdingBucketFor(type: string): HoldingBucket {
  const squashed = type.toLowerCase().replace(/[^a-z0-9]/g, '');
  for (const [pattern, bucket] of BUCKET_RULES) {
    if (pattern.test(squashed)) return bucket;
  }
  return 'money';
}

const LABELS: Record<string, string> = {
  // The fact sheet sends `equity` and production sends `stock`; every screen
  // words either one as Stocks.
  equity: 'Stocks',
  stock: 'Stocks',
  stocks: 'Stocks',
  fd: 'FD',
  debt: 'Debt',
  gold: 'Gold',
  cash: 'Cash',
  other: 'Other',
};

/**
 * Per-bucket colours. Equity and debt keep the values the donut already used,
 * so the fund-details chart is unchanged for funds that only report those two.
 */
const BUCKET_COLORS: Record<HoldingBucket, string> = {
  stocks: '#b277ff',
  fd: '#f97171',
  gold: '#c08a2e',
  money: '#7a5af8',
};

/** Overrides for types that read as their own thing inside a bucket. */
const COLORS: Record<string, string> = {
  cash: '#12b76a',
};

function labelFor(type: string): string {
  const key = type.toLowerCase();
  if (LABELS[key]) return LABELS[key];
  return type.charAt(0).toUpperCase() + type.slice(1);
}

/**
 * Turn a raw split into renderable slices.
 *
 * Percentages are re-based on their own total rather than assumed to add to
 * 100: a fund reporting 65/25/10 and one reporting 0.65/0.25/0.10 both have to
 * draw the same donut.
 */
export function toAllocationSlices(
  items: AllocationItem[] | null | undefined,
): AllocationSlice[] {
  if (!items?.length) return [];

  const usable = items.filter(
    (item) =>
      item.type?.trim() &&
      Number.isFinite(item.percentage) &&
      item.percentage > 0,
  );
  const total = usable.reduce((sum, item) => sum + item.percentage, 0);
  if (!usable.length || total <= 0) return [];

  return usable.map((item) => {
    const type = item.type.trim();
    const key = type.toLowerCase();
    const bucket = holdingBucketFor(type);
    return {
      key,
      label: labelFor(type),
      percent: Math.round((item.percentage / total) * 100),
      color: COLORS[key] ?? BUCKET_COLORS[bucket],
      bucket,
    };
  });
}

/** The fact sheet's equity/debt pair, in the same shape as everything else. */
export function allocationSlicesFromFactSheet(
  allocation: FundAllocation | null | undefined,
): AllocationSlice[] {
  if (!allocation) return [];
  return toAllocationSlices([
    { type: 'debt', percentage: allocation.debtPercent },
    { type: 'equity', percentage: allocation.equityPercent },
  ]);
}

/**
 * Split an amount across the slices.
 *
 * Largest-remainder apportionment, so the parts always add back up to the
 * amount on screen — naive rounding leaves ₹100 split as ₹65 + ₹25 + ₹9.
 */
export function apportionAmount(
  slices: AllocationSlice[],
  amount: number,
): number[] {
  const whole = Number.isFinite(amount) ? Math.max(0, Math.floor(amount)) : 0;
  const total = slices.reduce((sum, slice) => sum + slice.percent, 0);
  if (!slices.length || total <= 0) return slices.map(() => 0);

  const exact = slices.map((slice) => (whole * slice.percent) / total);
  const values = exact.map((value) => Math.floor(value));
  let remainder = whole - values.reduce((sum, value) => sum + value, 0);

  const byFraction = exact
    .map((value, index) => ({ index, fraction: value - values[index] }))
    .sort((a, b) => b.fraction - a.fraction);

  for (const entry of byFraction) {
    if (remainder <= 0) break;
    values[entry.index] += 1;
    remainder -= 1;
  }

  return values;
}
