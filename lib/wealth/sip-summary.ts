import { formatRupees } from '@/lib/utils/currency';

/**
 * Formatting + projection helpers for the SIP confirmation/success cards.
 *
 * Amount / frequency / fund / dates are REAL (from the investment order). The
 * projection is an illustrative estimate — there is no returns figure in the
 * fund API — computed from a single documented assumption, never presented as a
 * guarantee (the copy reads "could grow to").
 */

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function ordinal(day: number): string {
  if (day >= 11 && day <= 13) return `${day}th`;
  switch (day % 10) {
    case 1:
      return `${day}st`;
    case 2:
      return `${day}nd`;
    case 3:
      return `${day}rd`;
    default:
      return `${day}th`;
  }
}

/** ISO date (or Date) → `17th June 2026`. Null for missing/invalid input. */
export function formatSipDate(
  value: string | Date | null | undefined,
): string | null {
  if (!value) return null;
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return null;
  return `${ordinal(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

/**
 * Device's local calendar day, pinned to UTC midnight so it formats through the
 * same UTC getters `formatSipDate` uses on API dates.
 */
function todayAsUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

/**
 * First debit date shown on the confirmation screen.
 *
 * A daily SIP always starts tomorrow — the order is created before the day's
 * cut-off, so the API's start date lags a day behind what the user is told.
 * Every other frequency uses the date the order actually carries.
 */
export function resolveSipFirstPaymentDate(
  frequency: string | null | undefined,
  startDate: string | null | undefined,
): Date | null {
  if (frequency?.toLowerCase() === 'daily') {
    const tomorrow = todayAsUtc();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    return tomorrow;
  }
  if (!startDate) return null;
  const parsed = new Date(startDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** Advance by `days` working days (Mon–Fri), skipping weekends. */
export function addWorkingDays(date: Date, days: number): Date {
  const result = new Date(date.getTime());
  let added = 0;
  while (added < days) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) added += 1;
  }
  return result;
}

/** Units land three working days after the money leaves the bank. */
export const UNIT_ALLOCATION_WORKING_DAYS = 3;

export function resolveUnitAllocationDate(
  firstPaymentDate: Date | null,
): Date | null {
  if (!firstPaymentDate) return null;
  return addWorkingDays(firstPaymentDate, UNIT_ALLOCATION_WORKING_DAYS);
}

export function formatSipAmount(amount: number | null | undefined): string {
  return formatRupees(Math.max(0, Math.round(amount ?? 0)));
}

/** `daily` → `Daily`, `monthly` → `Monthly`; passthrough for anything else. */
export function formatSipFrequency(
  frequency: string | null | undefined,
): string {
  if (!frequency) return '';
  const lower = frequency.toLowerCase();
  if (lower === 'daily') return 'Daily';
  if (lower === 'monthly') return 'Monthly';
  return frequency.charAt(0).toUpperCase() + frequency.slice(1);
}

/** `₹50` + `Daily` → `₹50/day`. */
export function formatSipContribution(
  amount: number | null | undefined,
  frequency: string | null | undefined,
): string {
  const suffix = frequency?.toLowerCase() === 'monthly' ? '/mo' : '/day';
  return `${formatSipAmount(amount)}${suffix}`;
}

// --- Illustrative projection (NOT advice, NOT a guarantee) --------------------

/** Illustration horizon. */
const PROJECTION_YEARS = 10;

export interface RecurringInvestmentProjectionInput {
  amount: number | null | undefined;
  frequency: string | null | undefined;
  years: number;
  annualReturn: number;
}

export interface RecurringInvestmentProjection {
  futureValue: number;
  investedAmount: number;
  years: number;
}

export function formatCompactSipAmount(value: number): string {
  const amount = Math.max(0, Math.round(Number.isFinite(value) ? value : 0));

  const compact = (divisor: number, suffix: string, decimals: number) => {
    const formatted = (amount / divisor).toFixed(decimals).replace(/\.0$/, '');
    return `₹${formatted}${suffix}`;
  };

  if (amount >= 10_000_000) return compact(10_000_000, 'Cr', 1);
  if (amount >= 100_000) return compact(100_000, 'L', 1);
  if (amount >= 1_000) {
    return compact(1_000, 'K', amount < 10_000 ? 1 : 0);
  }
  return formatSipAmount(amount);
}

/**
 * Future value of equal recurring contributions paid at the beginning of each
 * period. `annualReturn` is an effective annual rate (for example, `0.14`).
 */
export function projectRecurringInvestment({
  amount,
  frequency,
  years,
  annualReturn,
}: RecurringInvestmentProjectionInput): RecurringInvestmentProjection {
  const contribution = Number.isFinite(amount)
    ? Math.max(0, Number(amount))
    : 0;
  const periodsPerYear = frequency?.toLowerCase() === 'monthly' ? 12 : 365;
  const projectionYears = Number.isFinite(years) ? Math.max(0, years) : 0;
  const periods = Math.round(periodsPerYear * projectionYears);
  const normalizedAnnualReturn =
    Number.isFinite(annualReturn) && annualReturn > -1 ? annualReturn : 0;
  const ratePerPeriod =
    Math.pow(1 + normalizedAnnualReturn, 1 / periodsPerYear) - 1;
  const investedAmount = contribution * periods;

  const futureValue =
    ratePerPeriod === 0
      ? investedAmount
      : contribution *
        ((Math.pow(1 + ratePerPeriod, periods) - 1) / ratePerPeriod) *
        (1 + ratePerPeriod);

  return {
    futureValue: Math.round(futureValue),
    investedAmount: Math.round(investedAmount),
    years: projectionYears,
  };
}

/**
 * Future value of a recurring SIP contribution, for the "could grow to" figure.
 *
 * Illustrative only. The rate is passed in rather than fixed here: it belongs
 * to the fund the user actually picked (see `lib/wealth/fund-returns`), and
 * baking one in is how the amount screen ended up projecting at 14% while the
 * confirmation screen labelled the same number 12%.
 */
export function projectSipGrowth(
  amount: number | null | undefined,
  frequency: string | null | undefined,
  annualReturn: number,
  years = PROJECTION_YEARS,
): { futureValue: number; years: number } {
  const projection = projectRecurringInvestment({
    amount,
    frequency,
    years,
    annualReturn,
  });
  return { futureValue: projection.futureValue, years: projection.years };
}
