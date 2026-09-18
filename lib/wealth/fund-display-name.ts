import type {
  FundDetailsResponse,
  InvestmentOrderListItem,
} from '@/api/types/wealth';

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

/**
 * The name an order row shows: the alias the list itself carries, else the
 * alias of the matching catalogue fund, else the order's own `fundName`.
 */
export function orderDisplayName(
  order: Pick<InvestmentOrderListItem, 'fundAlias' | 'isin'>,
  funds: readonly FundDetailsResponse[] | undefined,
  fallback: string,
): string {
  return (
    order.fundAlias?.trim() ||
    fundDisplayName(findFundByIsin(funds, order.isin), fallback)
  );
}

/**
 * True once every listed order names its own alias, so the catalogue is not
 * needed to draw the list. An empty list needs nothing either. Undefined
 * (not loaded yet) is not "carries" — the caller decides what to do while
 * the list is still on its way.
 */
export function ordersCarryFundAlias(
  orders: readonly Pick<InvestmentOrderListItem, 'fundAlias'>[] | undefined,
): boolean {
  return orders !== undefined && orders.every((o) => o.fundAlias !== undefined);
}
