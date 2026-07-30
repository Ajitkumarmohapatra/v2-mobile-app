import type { FundInDepthDetails } from '@/api/types/wealth';

/**
 * The annualised return figure used to illustrate a fund's growth.
 *
 * `GET /wealth/funds/:isin/details` carries no numeric return field — the
 * curated fact sheet only has display strings (`summary.returns` = `"~16.9%"`,
 * a `5Y return` row = `"16.93% p.a."`). So the figure is parsed out, and every
 * consumer is told which of the two it got:
 *
 * - `fund`    — the fund's own published figure. Trailing, i.e. past performance.
 * - `assumed` — the house assumption, used when a fund has no fact sheet (that
 *   endpoint 404s for funds without curated details) or the sheet's figure is
 *   unusable. The UI must say the projection is generic in this case.
 *
 * Nothing here is a forecast. A projection built on this is an illustration of
 * compounding at a stated rate, never a claim about future returns.
 */
export interface FundAnnualReturn {
  /** Effective annual rate, e.g. `0.169`. */
  rate: number;
  source: 'fund' | 'assumed';
  /** Display percentage, e.g. `16.9`. */
  percent: number;
  /** What the rate is derived from, for the disclosure line. */
  basis: string;
}

/** House assumption when a fund publishes no usable figure of its own. */
export const ASSUMED_ANNUAL_RETURN = 0.14;

const ASSUMED_BASIS = 'an assumed 14% a year';

/**
 * Band a parsed figure has to fall in to be believable.
 *
 * A curated string can carry anything; a "return" outside this is a parse
 * accident (a fund size, an expense ratio, a typo) and must not silently drive
 * a projection.
 */
const MIN_PLAUSIBLE_PERCENT = 0;
const MAX_PLAUSIBLE_PERCENT = 40;

/** Details rows that carry a trailing return, best first. */
const RETURN_LABEL_PATTERN = /(\d+)\s*y(?:ea)?r?\s*return/i;

function parsePercent(value: string | null | undefined): number | null {
  if (!value) return null;
  // First percentage in the string: "~16.9% p.a. · 5Y" → 16.9.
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

/**
 * Resolve the rate to illustrate this fund with.
 *
 * `summary.returns` is the figure the fund-details screen already shows, so
 * using it first keeps the two screens telling the same story. The longest
 * horizon in `details` is the fallback, because a 5Y number is a steadier basis
 * than a 1Y one.
 */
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

/** One line of disclosure, matched to where the rate actually came from. */
export function annualReturnDisclosure(value: FundAnnualReturn): string {
  return value.source === 'fund'
    ? `Illustration only, at ${value.percent}% a year (${value.basis}). Past returns do not predict future returns.`
    : `Illustration only, at ${value.percent}% a year. This fund publishes no return figure, so a generic rate is used.`;
}
