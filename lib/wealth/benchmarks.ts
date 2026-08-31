export interface Benchmark {
  key: string;
  label: string;
  labelLines: [string, string];
  rate: number;
}

export const DEFAULT_INVESTMENT_RETURN_RATE = 0.15;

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

export const GROWTH_BENCHMARKS: Benchmark[] = [SAVINGS_BENCHMARK, FD_BENCHMARK];

export const INFLATION_RATE = 0.06;

export function formatRatePercent(rate: number): string {
  if (!Number.isFinite(rate)) return '—';
  const percent = rate * 100;
  const rounded = Math.round(percent * 10) / 10;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)}%`;
}
