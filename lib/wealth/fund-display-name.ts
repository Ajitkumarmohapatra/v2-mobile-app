import type { FundDetailsResponse } from '@/api/types/wealth';

/** The alias when the fund has one, else what the screen showed before. */
export function fundDisplayName(
  fund: Pick<FundDetailsResponse, 'alias'> | null | undefined,
  fallback: string,
): string {
  return fund?.alias?.trim() || fallback;
}

/** Exact match — unlike `pickFundFromList`, an unknown ISIN resolves to nothing. */
export function findFundByIsin(
  funds: readonly FundDetailsResponse[] | undefined,
  isin: string | null | undefined,
): FundDetailsResponse | undefined {
  const key = isin?.trim().toUpperCase();
  if (!key || !funds?.length) return undefined;
  return funds.find((fund) => fund.isin?.trim().toUpperCase() === key);
}
