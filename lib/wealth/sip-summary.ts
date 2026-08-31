import { formatRupees } from '@/lib/utils/currency';

export function formatSipAmount(amount: number | null | undefined): string {
  return formatRupees(Math.max(0, Math.round(amount ?? 0)));
}

export function formatSipFrequency(
  frequency: string | null | undefined,
): string {
  if (!frequency) return '';
  const lower = frequency.toLowerCase();
  if (lower === 'daily') return 'Daily';
  if (lower === 'monthly') return 'Monthly';
  return frequency.charAt(0).toUpperCase() + frequency.slice(1);
}

export function formatSipContribution(
  amount: number | null | undefined,
  frequency: string | null | undefined,
  isSip = true,
): string {
  if (!isSip) return formatSipAmount(amount);
  const suffix = frequency?.toLowerCase() === 'monthly' ? '/mo' : '/day';
  return `${formatSipAmount(amount)}${suffix}`;
}

const PROJECTION_YEARS = 10;

export type InvestmentProjectionMode = 'daily' | 'monthly' | 'lumpsum';

export interface InvestmentProjectionInput {
  amount: number | null | undefined;
  mode: InvestmentProjectionMode;
  years: number;
  annualReturn: number;
}

export interface InvestmentProjection {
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

export function projectInvestment({
  amount,
  mode,
  years,
  annualReturn,
}: InvestmentProjectionInput): InvestmentProjection {
  const contribution = Number.isFinite(amount)
    ? Math.max(0, Number(amount))
    : 0;
  const periodsPerYear = mode === 'monthly' ? 12 : 365;
  const projectionYears = Number.isFinite(years) ? Math.max(0, years) : 0;
  const normalizedAnnualReturn =
    Number.isFinite(annualReturn) && annualReturn > -1 ? annualReturn : 0;

  if (mode === 'lumpsum') {
    return {
      futureValue: Math.round(
        contribution * Math.pow(1 + normalizedAnnualReturn, projectionYears),
      ),
      investedAmount: Math.round(contribution),
      years: projectionYears,
    };
  }

  const periods = Math.round(periodsPerYear * projectionYears);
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

export function projectInvestmentGrowth(
  amount: number | null | undefined,
  mode: InvestmentProjectionMode,
  annualReturn: number,
  years = PROJECTION_YEARS,
): { futureValue: number; years: number } {
  const projection = projectInvestment({
    amount,
    mode,
    years,
    annualReturn,
  });
  return { futureValue: projection.futureValue, years: projection.years };
}
