import { IncomeSlab } from '@/api/types/user.types';

/**
 * Suggested daily SIP amount (₹/day) for each yearly income slab.
 * Shown on the amount-selection screen's "Not sure how much to invest?" helper.
 */
export enum IncomeSuggestedDailyAmount {
  UPTO_RS_5_LAKHS = 51,
  RS_5_LAKHS_TO_RS_10_LAKHS = 151,
  RS_10_LAKHS_TO_RS_25_LAKHS = 351,
  ABOVE_RS_25_LAKHS = 751,
}

/** `IncomeSlab` (backend string) → suggested ₹/day. */
export const INCOME_SLAB_SUGGESTED_DAILY_AMOUNT: Record<
  IncomeSlab,
  IncomeSuggestedDailyAmount
> = {
  [IncomeSlab.UPTO_RS_5_LAKHS]: IncomeSuggestedDailyAmount.UPTO_RS_5_LAKHS,
  [IncomeSlab.RS_5_LAKHS_TO_RS_10_LAKHS]:
    IncomeSuggestedDailyAmount.RS_5_LAKHS_TO_RS_10_LAKHS,
  [IncomeSlab.RS_10_LAKHS_TO_RS_25_LAKHS]:
    IncomeSuggestedDailyAmount.RS_10_LAKHS_TO_RS_25_LAKHS,
  [IncomeSlab.ABOVE_RS_25_LAKHS]: IncomeSuggestedDailyAmount.ABOVE_RS_25_LAKHS,
};

/** Suggested ₹/day for a stored `incomeSlab`, or `null` when it is unknown. */
export function suggestedDailyAmountForIncome(
  incomeSlab: string | null | undefined,
): IncomeSuggestedDailyAmount | null {
  if (!incomeSlab) return null;
  return (
    INCOME_SLAB_SUGGESTED_DAILY_AMOUNT[incomeSlab as IncomeSlab] ?? null
  );
}
