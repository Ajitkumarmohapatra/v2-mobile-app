import { LOAN_AGAINST_FUNDS_LTV } from '@/lib/borrow';
import { formatRupees } from '@/lib/utils/currency';
import { DEFAULT_INVESTMENT_RETURN_RATE } from '@/lib/wealth/benchmarks';
import {
  formatCompactSipAmount,
  projectInvestment,
} from '@/lib/wealth/sip-summary';

export const GROW_ANNUAL_RETURN = DEFAULT_INVESTMENT_RETURN_RATE;
export const GROW_YEARS = 5;
export const GROW_MIN_DAILY = 21;
export const GROW_MAX_DAILY = 501;
export const GROW_DEFAULT_DAILY = 101;
export const GROW_DAILY_STEP = 10;
export const GROW_FOOTNOTE = `*Indicative, at a ~15% p.a. target. Mutual fund investments are subject to market risk, returns are not guaranteed.`;

export interface IntentEstimateCaption {
  prefix: string;
  highlight: string;
  suffix: string;
}

export function formatIntentHeadline(value: number): string {
  const amount = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));
  if (amount >= 10_000_000) return `₹${(amount / 10_000_000).toFixed(2)}Cr`;
  if (amount >= 100_000) return `₹${(amount / 100_000).toFixed(2)}L`;
  return formatCompactSipAmount(amount);
}

export interface IntentGrowthEstimate {
  futureValue: number;
  investedAmount: number;
  headline: string;
  headlineSuffix: string;
  caption: IntentEstimateCaption;
}

export function estimateIntentGrowth(
  dailyAmount: number,
): IntentGrowthEstimate {
  const { futureValue, investedAmount } = projectInvestment({
    amount: dailyAmount,
    mode: 'daily',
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

export const BORROW_LTV = LOAN_AGAINST_FUNDS_LTV;
export const BORROW_ANNUAL_RATE = 0.0999;
export const BORROW_MIN_PORTFOLIO = 10_000;
export const BORROW_MAX_PORTFOLIO = 5_000_000;
export const BORROW_DEFAULT_PORTFOLIO = 500_000;
export const BORROW_PORTFOLIO_STEP = 10_000;

export const BORROW_FOOTNOTE = `Estimate based on ~50% of equity MF value. Final eligibility depends on fund type and lender approval.`;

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

export const INTENT_CALCULATOR_LABEL = {
  save: 'Calculate growth',
  borrow: 'Calculate borrow',
} as const;

export const INTENT_SLIDER_LABEL = {
  save: 'Daily investment amount',
  borrow: 'Mutual fund portfolio value',
} as const;

export const INTENT_SLIDER_HINT = {
  save: 'Adjusts the estimated five-year value shown above.',
  borrow: 'Adjusts the estimated borrowing limit shown above.',
} as const;
