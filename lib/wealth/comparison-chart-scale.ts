/**
 * Vertical scale for the SIP comparison chart.
 *
 * Every bar on that chart is the same contribution held for the same three
 * years, so they all carry an almost identical principal and the entire story
 * lives in the few percent of growth stacked on top. On a rupee axis that story
 * disappears: the bars come out within a handful of pixels of each other, and
 * the gridlines land on numbers nobody reads. (The chart previously worked
 * around this by drawing gridlines at eased fractions of its own height, which
 * looked like a scale but corresponded to no value.)
 *
 * So the axis measures growth over the invested amount instead. `0%` is the
 * invested-amount line and the ticks above it are the return each option
 * earned, which is the comparison the screen is actually making.
 *
 * The principal is drawn below that line as a fixed base band rather than to
 * scale. It is the same figure for every bar, so compressing it distorts no
 * comparison between them, and the `0%` line labels exactly what it is. Bars
 * whose principals differ keep their relative sizes within that band.
 */

export interface ComparisonScaleInput {
  /** Projected value per bar, in rupees. */
  values: number[];
  /** Amount contributed per bar, in rupees. Parallel to {@link values}. */
  investedAmounts: number[];
  /** Value the reference (inflation) line marks. Non-positive hides it. */
  referenceValue: number;
}

export interface ComparisonScale {
  /** Top of the growth axis, as a fraction (`0.25` = +25%). */
  domainMax: number;
  /** Tick fractions, ascending, always starting at `0`. */
  ticks: number[];
  /** Growth over principal per bar, as a fraction, floored at `0`. */
  growths: number[];
  /** Principal per bar relative to the largest principal, `0`–`1`. */
  principalRatios: number[];
  /** Reference growth fraction, or `null` when absent or off-scale. */
  referenceGrowth: number | null;
}

/**
 * Tick sizes the axis is allowed to use, smallest first. Every entry reads
 * cleanly as a percentage ("2.5%", "5%") — no thirds, no sixteenths.
 */
const TICK_STEPS = [0.005, 0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1];

/** At most this many gaps between ticks, so the grid never turns into ruled paper. */
const MAX_INTERVALS = 5;

/**
 * Clear space kept above the tallest bar. Deliberately small: the chart already
 * reserves a band above the plot for value labels, and padding the peak harder
 * than this pushes a realistic three-year spread (~22%) off the 5% step and
 * onto a coarse 10% one.
 */
const HEADROOM = 0.06;

/** Floor for the axis top, so a flat chart still shows a readable scale. */
const MIN_DOMAIN = 0.05;

function growthOf(value: number, invested: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(invested) || invested <= 0) {
    return 0;
  }
  return Math.max(0, (value - invested) / invested);
}

export function buildComparisonScale({
  values,
  investedAmounts,
  referenceValue,
}: ComparisonScaleInput): ComparisonScale {
  const maxInvested = investedAmounts.reduce(
    (max, amount) => (Number.isFinite(amount) && amount > max ? amount : max),
    0,
  );

  const growths = values.map((value, index) =>
    growthOf(value, investedAmounts[index] ?? maxInvested),
  );

  const referenceGrowth =
    Number.isFinite(referenceValue) && referenceValue > 0 && maxInvested > 0
      ? growthOf(referenceValue, maxInvested)
      : null;

  const peak = Math.max(0, ...growths, referenceGrowth ?? 0);

  // Pick the step against the padded peak rather than the raw one, so the
  // headroom cannot push the tick count past MAX_INTERVALS.
  const target = Math.max(peak * (1 + HEADROOM), MIN_DOMAIN);
  const step =
    TICK_STEPS.find((candidate) => target / candidate <= MAX_INTERVALS) ??
    TICK_STEPS[TICK_STEPS.length - 1];
  const domainMax = Math.ceil(target / step) * step;

  const intervals = Math.max(1, Math.round(domainMax / step));
  const ticks = Array.from(
    { length: intervals + 1 },
    // Re-derive each tick from the index; accumulating `step` drifts in binary.
    (_, index) => Math.round(index * step * 1e6) / 1e6,
  );

  return {
    domainMax,
    ticks,
    growths,
    principalRatios: investedAmounts.map((amount) =>
      maxInvested > 0 && Number.isFinite(amount)
        ? Math.max(0, Math.min(1, amount / maxInvested))
        : 0,
    ),
    referenceGrowth:
      referenceGrowth !== null && referenceGrowth <= domainMax
        ? referenceGrowth
        : null,
  };
}
