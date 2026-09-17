import type { PortfolioSummaryResponse } from '../../api/types/wealth/portfolio.types';
import {
  monthlyContribution,
  projectPortfolio,
  type ProjectionOrder,
} from './projection';

export interface OrderFacts extends ProjectionOrder {
  id: string;
}
export interface TotalValueInput {
  summary: PortfolioSummaryResponse | undefined;
  summaryFailed: boolean;
  orders: readonly OrderFacts[];
  ordersUnavailable?: boolean;
}
export type AmountValue =
  { kind: 'amount'; value: number } | { kind: 'unknown' };
export type PortfolioProjection = ReturnType<typeof projectPortfolio>;
export interface TotalValueModel {
  totalValue: AmountValue;
  invested: AmountValue;
  returns: AmountValue;
  gainPct: number | null;
  projection: PortfolioProjection | null;
}
function amount(value: number | undefined): AmountValue {
  return typeof value === 'number' && Number.isFinite(value)
    ? { kind: 'amount', value }
    : { kind: 'unknown' };
}
export function buildTotalValueModel(input: TotalValueInput): TotalValueModel {
  const summary = input.summaryFailed ? undefined : input.summary;
  // The ledger build reports invested money with the in-transit part already
  // inside; older builds report allotted money only, so it is added here.
  const invested = summary
    ? summary.totalInvestedAmount +
      (summary.investedIncludesPending ? 0 : summary.pendingInvestmentAmount)
    : undefined;
  const totalValue = amount(summary?.currentMarketValue);
  const returns = amount(summary?.returnsAndLoss);
  return {
    totalValue,
    invested: amount(invested),
    returns,
    gainPct:
      invested !== undefined &&
      Number.isFinite(invested) &&
      invested > 0 &&
      returns.kind === 'amount'
        ? (returns.value / invested) * 100
        : null,
    projection:
      input.ordersUnavailable || totalValue.kind !== 'amount'
        ? null
        : projectPortfolio(totalValue.value, monthlyContribution(input.orders)),
  };
}
