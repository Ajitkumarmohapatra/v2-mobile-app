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
}

const LABELS: Record<string, string> = {
  // Production sends `equity`; every screen words it as Stocks.
  equity: 'Stocks',
  stocks: 'Stocks',
  fd: 'FD',
  debt: 'Debt',
  gold: 'Gold',
  cash: 'Cash',
};

/**
 * Per-bucket colours. Equity and debt keep the values the donut already used,
 * so the fund-details chart is unchanged for funds that only report those two.
 */
const COLORS: Record<string, string> = {
  equity: '#b277ff',
  stocks: '#b277ff',
  debt: '#f97171',
  fd: '#f97171',
  gold: '#c08a2e',
  cash: '#12b76a',
};

const FALLBACK_COLORS = ['#2e6be6', '#12b76a', '#c08a2e', '#7a5af8', '#f04438'];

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

  return usable.map((item, index) => {
    const key = item.type.trim().toLowerCase();
    return {
      key,
      label: labelFor(item.type.trim()),
      percent: Math.round((item.percentage / total) * 100),
      color: COLORS[key] ?? FALLBACK_COLORS[index % FALLBACK_COLORS.length],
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
