import { toIsoDate } from '@/lib/utils/iso-date';

/**
 * What core-server assigns a new order's goal when the investor has not said:
 * ten lakh rupees, five years out. Orders created before targets were stored
 * come back with nulls, and this stands in for them so the goal card and the
 * projection have something to work from.
 */
export const GOAL_TARGET_AMOUNT_DEFAULT = 1_000_000;
export const GOAL_TARGET_YEARS_DEFAULT = 5;

/** `YYYY-MM-DD`, five years from today. */
export function defaultGoalTargetDate(from = new Date()): string {
  return toIsoDate(
    new Date(
      from.getFullYear() + GOAL_TARGET_YEARS_DEFAULT,
      from.getMonth(),
      from.getDate(),
    ),
  );
}
