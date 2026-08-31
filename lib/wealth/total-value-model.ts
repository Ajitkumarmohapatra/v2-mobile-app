import type { PortfolioSummaryResponse } from '../../api/types/wealth/portfolio.types';
import { isLiveSipStatus } from './sip-order-status';

export interface OrderFacts {
  id: string;
  sipAmount: number;
  frequency: string | null;
  status: string;
}

export interface TotalValueInput {
  summary: PortfolioSummaryResponse | undefined;
  summaryFailed: boolean;
  orders: readonly OrderFacts[];
  ordersUnavailable?: boolean;
}

export type AmountValue =
  { kind: 'amount'; value: number } | { kind: 'unknown' };

export interface PortfolioProjection {
  currentValue: number;
  contributions: number;
  growth: number;
  total: number;
  ratePercent: number;
}

export interface TotalValueModel {
  totalValue: AmountValue;
  invested: AmountValue;
  returns: AmountValue;
  xirr: number | null;
  projection: PortfolioProjection | null;
}

const PROJECTION_DAYS = 365;
const PROJECTION_MONTHS = 12;
function token(value: string | null | undefined): string {
  return String(value ?? '')
    .trim()
    .toLowerCase();
}

function validSipAmount(value: number): number {
  return Number.isFinite(value) && value > 0 ? value : 0;
}

function projectedScheduleValue(
  amount: number,
  installments: number,
  annualFactor: number,
): number {
  let value = 0;
  for (let installment = 1; installment <= installments; installment += 1) {
    const yearsRemaining = (installments - installment) / installments;
    value += amount * annualFactor ** yearsRemaining;
  }
  return value;
}

function sumActiveSipAmount(
  orders: readonly OrderFacts[],
  frequency: 'daily' | 'monthly',
): number {
  return orders
    .filter(
      (order) =>
        isLiveSipStatus(order.status) && token(order.frequency) === frequency,
    )
    .reduce((total, order) => total + validSipAmount(order.sipAmount), 0);
}

function buildProjection(
  summary: PortfolioSummaryResponse,
  orders: readonly OrderFacts[],
): PortfolioProjection | null {
  if (!Number.isFinite(summary.currentMarketValue)) return null;

  const ratePercent = summary.xirr;
  if (!Number.isFinite(ratePercent) || ratePercent <= -100) return null;
  const dailyAmount = sumActiveSipAmount(orders, 'daily');
  const monthlyAmount = sumActiveSipAmount(orders, 'monthly');
  const annualFactor = 1 + ratePercent / 100;
  const rawContributions =
    dailyAmount * PROJECTION_DAYS + monthlyAmount * PROJECTION_MONTHS;
  const projectedValue =
    summary.currentMarketValue * annualFactor +
    projectedScheduleValue(dailyAmount, PROJECTION_DAYS, annualFactor) +
    projectedScheduleValue(monthlyAmount, PROJECTION_MONTHS, annualFactor);

  const currentValue = Math.round(summary.currentMarketValue);
  const contributions = Math.round(rawContributions);
  const growth = Math.round(
    projectedValue - summary.currentMarketValue - rawContributions,
  );

  return {
    currentValue,
    contributions,
    growth,
    total: currentValue + contributions + growth,
    ratePercent,
  };
}

export function buildTotalValueModel(input: TotalValueInput): TotalValueModel {
  const { summary } = input;
  if (input.summaryFailed || !summary) {
    return {
      totalValue: { kind: 'unknown' },
      invested: { kind: 'unknown' },
      returns: { kind: 'unknown' },
      xirr: null,
      projection: null,
    };
  }

  return {
    totalValue: { kind: 'amount', value: summary.currentMarketValue },
    invested: { kind: 'amount', value: summary.totalInvestedAmount },
    returns: { kind: 'amount', value: summary.returnsAndLoss },
    xirr: Number.isFinite(summary.xirr) ? summary.xirr : null,
    projection: input.ordersUnavailable
      ? null
      : buildProjection(summary, input.orders),
  };
}
