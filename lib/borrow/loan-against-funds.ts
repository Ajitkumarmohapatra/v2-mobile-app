/**
 * Share of a holding's value a loan against it can release.
 *
 * A lender never lends the full value of the units it holds as collateral —
 * the gap is what absorbs a market fall before the loan goes underwater. Until
 * `GET /lamf/portfolio` (which carries a per-lender `ltv`) is wired into the
 * withdraw screen, this is the number the comparison quotes, which is why every
 * borrow figure it produces is prefixed "up to" and starred.
 */
export const LOAN_AGAINST_FUNDS_LTV = 0.75;

/** What the same holdings could release as a loan instead of a redemption. */
export function loanAgainstFundsAmount(redeemableAmount: number): number {
  if (!Number.isFinite(redeemableAmount) || redeemableAmount <= 0) return 0;
  // Floored, never rounded up: quoting a rupee more than the lender can give
  // is the one error the user notices at the end of the flow.
  return Math.floor(redeemableAmount * LOAN_AGAINST_FUNDS_LTV);
}
