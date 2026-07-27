/**
 * Progress toward the holdings value at which a credit line unlocks.
 *
 * Kept as a pure function so the number on the dashboard, the copy under it,
 * and anything that later gates the Borrow tab all read from one rule.
 */

/** Holdings value that unlocks a credit line. */
export const CREDIT_LINE_UNLOCK_AMOUNT = 25_000;

/**
 * A fill this small is a rounding artefact of a real, non-zero balance — show
 * a sliver rather than an empty track, which would read as "nothing invested".
 */
const MIN_VISIBLE_FRACTION = 0.02;

export interface CreditLineProgress {
  /** Holdings counted toward the unlock, never negative. */
  holdingsValue: number;
  threshold: number;
  unlocked: boolean;
  /** Still needed to unlock. `0` once unlocked. */
  remaining: number;
  /** Share of the threshold reached, clamped to 0–1. */
  fraction: number;
  /** Width for the bar fill — `fraction`, floored so real progress is visible. */
  barFraction: number;
  /** Whole percent, floored so 99.9% never reads as unlocked. */
  percent: number;
}

export function getCreditLineProgress(
  holdingsValue: number | null | undefined,
  threshold: number = CREDIT_LINE_UNLOCK_AMOUNT,
): CreditLineProgress {
  const safeThreshold =
    Number.isFinite(threshold) && threshold > 0
      ? threshold
      : CREDIT_LINE_UNLOCK_AMOUNT;
  const value =
    Number.isFinite(holdingsValue) && (holdingsValue as number) > 0
      ? (holdingsValue as number)
      : 0;

  const fraction = Math.min(1, value / safeThreshold);
  const unlocked = value >= safeThreshold;

  return {
    holdingsValue: value,
    threshold: safeThreshold,
    unlocked,
    remaining: unlocked ? 0 : safeThreshold - value,
    fraction,
    barFraction:
      fraction > 0 && fraction < MIN_VISIBLE_FRACTION
        ? MIN_VISIBLE_FRACTION
        : fraction,
    percent: unlocked ? 100 : Math.floor(fraction * 100),
  };
}
