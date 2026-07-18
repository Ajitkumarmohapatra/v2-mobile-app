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

/** ISO date → `17th June 2026`. Returns null for missing/invalid input. */
export function formatSipDate(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return `${ordinal(date.getUTCDate())} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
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

/** Assumed annualised return used purely to illustrate compounding. */
const ASSUMED_ANNUAL_RETURN = 0.12;
/** Illustration horizon. */
const PROJECTION_YEARS = 10;

/**
 * Future value of a recurring SIP contribution, for the "could grow to" figure.
 * Illustrative only — uses a fixed assumed return over a fixed horizon.
 */
export function projectSipGrowth(
  amount: number | null | undefined,
  frequency: string | null | undefined,
): { futureValue: number; years: number } {
  const contribution = Math.max(0, amount ?? 0);
  const perYear = frequency?.toLowerCase() === 'monthly' ? 12 : 365;
  const periods = perYear * PROJECTION_YEARS;
  const ratePerPeriod = ASSUMED_ANNUAL_RETURN / perYear;

  // FV of an ordinary annuity: C * [((1+r)^n - 1) / r]
  const futureValue =
    ratePerPeriod === 0
      ? contribution * periods
      : contribution *
        ((Math.pow(1 + ratePerPeriod, periods) - 1) / ratePerPeriod);

  return { futureValue: Math.round(futureValue), years: PROJECTION_YEARS };
}
