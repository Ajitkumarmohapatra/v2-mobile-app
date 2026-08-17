import { formatRupees } from '@/lib/utils/currency';
import {
  formatCompactSipAmount,
  projectRecurringInvestment,
} from '@/lib/wealth/sip-summary';

/**
 * Illustrative maths for the signup intent calculators.
 *
 * Frontend only — nothing here is quoted by an API. Both figures are estimates
 * shown before the user has an account, so the copy says "could" and every
 * screen carries the footnote that ships with these numbers.
 */

// --- Grow: daily SIP → 5-year value -----------------------------------------

/** Illustration target, not a promise. Mirrors the SIP screens' language. */
export const GROW_ANNUAL_RETURN = 0.15;
export const GROW_YEARS = 5;
export const GROW_MIN_DAILY = 21;
export const GROW_MAX_DAILY = 501;
export const GROW_DEFAULT_DAILY = 101;
export const GROW_DAILY_STEP = 10;

export const GROW_FOOTNOTE = `*Indicative, at a ~15% p.a. target. Mutual fund investments are subject to market risk, returns are not guaranteed.`;

/**
 * The caption in three pieces.
 *
 * The slider's own number is picked out in the highlight colour, so the
 * sentence shows at a glance which figure in it the handle is moving.
 */
export interface IntentEstimateCaption {
  prefix: string;
  highlight: string;
  suffix: string;
}

/**
 * Two decimals where {@link formatCompactSipAmount} keeps one.
 *
 * The headline is the one figure wired to the slider, and at a single decimal a
 * lakh-scale projection holds the same digits across tens of rupees of daily
 * investment — the number reads as stuck while the handle is clearly moving.
 */
export function formatIntentHeadline(value: number): string {
  const amount = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)}Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(2)}L`;
  return formatCompactSipAmount(amount);
}

export interface IntentGrowthEstimate {
  futureValue: number;
  investedAmount: number;
  /** Compact headline figure, e.g. `₹2.64L`. */
  headline: string;
  headlineSuffix: string;
  caption: IntentEstimateCaption;
}

export function estimateIntentGrowth(
  dailyAmount: number,
): IntentGrowthEstimate {
  const { futureValue, investedAmount } = projectRecurringInvestment({
    amount: dailyAmount,
    frequency: 'daily',
    years: GROW_YEARS,
    annualReturn: GROW_ANNUAL_RETURN,
  });

  return {
    futureValue,
    investedAmount,
    headline: formatIntentHeadline(futureValue),
    headlineSuffix: `in ${GROW_YEARS} years*`,
    caption: {
      prefix: 'Invest ',
      highlight: `${formatRupees(dailyAmount)} daily`,
      suffix: `, you'd put in ${formatCompactSipAmount(investedAmount)}, the rest is potential growth.`,
    },
  };
}

// --- Borrow: portfolio → eligible loan ---------------------------------------

/** Share of equity MF value lenders advance against. */
export const BORROW_LTV = 0.45;
export const BORROW_ANNUAL_RATE = 0.0999;
export const BORROW_MIN_PORTFOLIO = 10_000;
export const BORROW_MAX_PORTFOLIO = 5_000_000;
export const BORROW_DEFAULT_PORTFOLIO = 500_000;
export const BORROW_PORTFOLIO_STEP = 10_000;

export const BORROW_FOOTNOTE = `Estimate based on ~45% of equity MF value. Final eligibility depends on fund type and lender approval.`;

export interface IntentBorrowEstimate {
  eligibleAmount: number;
  monthlyInterest: number;
  headline: string;
  headlineSuffix: string;
  caption: IntentEstimateCaption;
}

export function estimateIntentBorrow(portfolio: number): IntentBorrowEstimate {
  const safePortfolio = Number.isFinite(portfolio) ? Math.max(0, portfolio) : 0;
  const eligibleAmount = Math.round(safePortfolio * BORROW_LTV);
  // Interest-only carry: LAMF is a credit line, so the monthly outgo people
  // compare against is the interest, not an EMI that also repays principal.
  const monthlyInterest = Math.round(
    (eligibleAmount * BORROW_ANNUAL_RATE) / 12,
  );

  return {
    eligibleAmount,
    monthlyInterest,
    headline: formatIntentHeadline(eligibleAmount),
    headlineSuffix: 'you could borrow against your mutual funds',
    caption: {
      prefix: 'On a ',
      highlight: `${formatCompactSipAmount(safePortfolio)} portfolio`,
      suffix: ` · approx ${formatRupees(monthlyInterest)}/month interest at 9.99% p.a.*`,
    },
  };
}

// --- Shared labels -----------------------------------------------------------

export const INTENT_CALCULATOR_LABEL = {
  save: 'Calculate growth',
  borrow: 'Calculate borrow',
} as const;

export const INTENT_SLIDER_LABEL = {
  save: 'Daily investment amount',
  borrow: 'Mutual fund portfolio value',
} as const;

/**
 * Spoken after the label, so a screen reader says what moving the slider
 * changes — the figure above it is the only thing this control affects.
 */
export const INTENT_SLIDER_HINT = {
  save: 'Adjusts the estimated five-year value shown above.',
  borrow: 'Adjusts the estimated borrowing limit shown above.',
} as const;
