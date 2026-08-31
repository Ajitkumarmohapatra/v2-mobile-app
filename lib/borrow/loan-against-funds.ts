export const LOAN_AGAINST_FUNDS_LTV = 0.5;

export function loanAgainstFundsAmount(redeemableAmount: number): number {
  if (!Number.isFinite(redeemableAmount) || redeemableAmount <= 0) return 0;
  return Math.floor(redeemableAmount * LOAN_AGAINST_FUNDS_LTV);
}
