/**
 * The alternatives a fund is compared against.
 *
 * House assumptions, not fund data and not live rates — a typical savings
 * account, a typical FD, and typical inflation. They live here rather than in
 * each screen because the same numbers appear on the amount screen's chart and
 * on a SIP's detail page, and two screens quoting different FD rates is the
 * kind of contradiction a user notices before we do.
 *
 * Revisit when the rate environment moves; anything derived from these must say
 * it is indicative.
 */
export interface Benchmark {
  key: string;
  label: string;
  /** Two-line label, for the bar chart's narrow columns. */
  labelLines: [string, string];
  /** Effective annual rate, e.g. `0.07`. */
  rate: number;
}

export const SAVINGS_BENCHMARK: Benchmark = {
  key: 'savings',
  label: 'Bank account',
  labelLines: ['Bank', 'Account'],
  rate: 0.02,
};

export const FD_BENCHMARK: Benchmark = {
  key: 'fd',
  label: 'Fixed deposit',
  labelLines: ['Fixed', 'Deposit'],
  rate: 0.07,
};

/** Ordered as they are charted: weakest alternative first. */
export const GROWTH_BENCHMARKS: Benchmark[] = [SAVINGS_BENCHMARK, FD_BENCHMARK];

/** Assumed inflation, for the reference line on the comparison chart. */
export const INFLATION_RATE = 0.06;

/** `0.07` → `7%`, `0.169` → `16.9%`. Trailing `.0` is dropped. */
export function formatRatePercent(rate: number): string {
  if (!Number.isFinite(rate)) return '—';
  const percent = rate * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}
