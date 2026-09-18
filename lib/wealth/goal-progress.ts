import { GROW_RETURN_RATE } from './projection';

/** Cap on the "at this pace" search: past this we say nothing rather than guess. */
export const GOAL_HORIZON_MONTHS = 50 * 12;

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

/**
 * Months until holdings plus a monthly instalment stream reach `target`, on
 * the same flat {@link GROW_RETURN_RATE} the projection calculator assumes.
 * Null when it never gets there within {@link GOAL_HORIZON_MONTHS}.
 */
export function monthsToTarget(
  holdings: number,
  monthly: number,
  target: number,
): number | null {
  if (target <= 0 || holdings >= target) return 0;
  if (monthly <= 0 && holdings <= 0) return null;
  const i = GROW_RETURN_RATE / 12;
  let value = holdings;
  for (let month = 1; month <= GOAL_HORIZON_MONTHS; month += 1) {
    value = (value + monthly) * (1 + i);
    if (value >= target) return month;
  }
  return null;
}

/** Whole months from `from` (default: now) to the month of `date`, never negative. */
export function monthsUntil(date: Date, from = new Date()): number {
  const months =
    (date.getFullYear() - from.getFullYear()) * 12 +
    (date.getMonth() - from.getMonth());
  return Math.max(0, months);
}

/**
 * The monthly instalment that grows `holdings` to `target` in `months`, on
 * {@link GROW_RETURN_RATE}. Zero when holdings alone get there; null when the
 * window is empty.
 */
export function requiredMonthly(
  holdings: number,
  target: number,
  months: number,
): number | null {
  if (months <= 0) return null;
  const i = GROW_RETURN_RATE / 12;
  const grown = holdings * (1 + i) ** months;
  if (grown >= target) return 0;
  const annuity = (((1 + i) ** months - 1) / i) * (1 + i);
  return (target - grown) / annuity;
}

/** `Dec 2034` for `months` from `from` (default: now). */
export function formatMonthsAhead(months: number, from = new Date()): string {
  const date = new Date(from.getFullYear(), from.getMonth() + months, 1);
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

/** `🏠 Home` → `Home`; the chip label minus its emoji. */
export function goalDisplayName(goal: string): string {
  return goal.replace(/^[^\p{L}\p{N}]+/u, '').trim() || goal;
}
