import type { FundInDepthDetails } from '@/api/types/wealth';
import { DEFAULT_INVESTMENT_RETURN_RATE } from '@/lib/wealth/benchmarks';

export interface FundAnnualReturn {
  rate: number;
  source: 'fund' | 'assumed';
  percent: number;
  basis: string;
}

export const ASSUMED_ANNUAL_RETURN = DEFAULT_INVESTMENT_RETURN_RATE;

const ASSUMED_BASIS = 'an assumed 15% a year';

const MIN_PLAUSIBLE_PERCENT = 0;
const MAX_PLAUSIBLE_PERCENT = 40;

const RETURN_LABEL_PATTERN = /(\d+)\s*y(?:ea)?r?\s*return/i;

function parsePercent(value: string | null | undefined): number | null {
  if (!value) return null;
  const match = value.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const percent = Number(match[1]);
  if (!Number.isFinite(percent)) return null;
  if (percent <= MIN_PLAUSIBLE_PERCENT || percent > MAX_PLAUSIBLE_PERCENT) {
    return null;
  }
  return percent;
}

export const assumedAnnualReturn = (): FundAnnualReturn => ({
  rate: ASSUMED_ANNUAL_RETURN,
  source: 'assumed',
  percent: Math.round(ASSUMED_ANNUAL_RETURN * 1000) / 10,
  basis: ASSUMED_BASIS,
});

export function resolveFundAnnualReturn(
  details: FundInDepthDetails | null | undefined,
): FundAnnualReturn {
  if (!details) return assumedAnnualReturn();

  const headline = parsePercent(details.summary?.returns);
  if (headline != null) {
    const suffix = details.summary?.returnsSuffix?.trim();
    return {
      rate: headline / 100,
      source: 'fund',
      percent: headline,
      basis: suffix ? `this fund's ${suffix}` : "this fund's published return",
    };
  }

  let best: { years: number; percent: number } | null = null;
  for (const row of details.details ?? []) {
    const labelMatch = row.label.match(RETURN_LABEL_PATTERN);
    if (!labelMatch) continue;
    const percent = parsePercent(row.value);
    if (percent == null) continue;
    const years = Number(labelMatch[1]);
    if (!Number.isFinite(years)) continue;
    if (!best || years > best.years) best = { years, percent };
  }

  if (best) {
    return {
      rate: best.percent / 100,
      source: 'fund',
      percent: best.percent,
      basis: `this fund's ${best.years}Y annualised return`,
    };
  }

  return assumedAnnualReturn();
}

export function annualReturnDisclosure(value: FundAnnualReturn): string {
  return value.source === 'fund'
    ? `Illustration only, at ${value.percent}% a year (${value.basis}). Past returns do not predict future returns.`
    : `Illustration only, at ${value.percent}% a year. This fund publishes no return figure, so a generic rate is used.`;
}
