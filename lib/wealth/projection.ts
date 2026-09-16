import type { InvestmentOrderListItem } from '../../api/types/wealth/portfolio.types';
import { isCollectingOrder } from './grow-dashboard-model';

export const GROW_RETURN_RATE = 0.12;
export const GROW_PROJECTION_YEARS = [1, 3, 5] as const;

export type ProjectionOrder = Pick<
  InvestmentOrderListItem,
  | 'sipAmount'
  | 'frequency'
  | 'systematic'
  | 'status'
  | 'cancellation'
  | 'orderState'
>;

export function monthlyContribution(
  orders: readonly ProjectionOrder[],
): number {
  return orders.reduce((total, order) => {
    if (
      !order.systematic ||
      !isCollectingOrder(order) ||
      !Number.isFinite(order.sipAmount) ||
      order.sipAmount <= 0
    )
      return total;
    const frequency = order.frequency?.toLowerCase();
    if (frequency === 'daily') return total + order.sipAmount * 30.4;
    if (frequency === 'monthly') return total + order.sipAmount;
    return total;
  }, 0);
}

export function projectPortfolio(
  currentValue: number,
  monthly: number,
  years = 3,
) {
  const months = Math.round(years * 12);
  const monthlyRate = (1 + GROW_RETURN_RATE) ** (1 / 12) - 1;
  const factor = (1 + monthlyRate) ** months;
  const total = currentValue * factor + (monthly * (factor - 1)) / monthlyRate;
  const contributions = monthly * months;
  return {
    currentValue,
    monthlyContribution: monthly,
    years,
    contributions,
    growth: total - currentValue - contributions,
    total,
    ratePercent: GROW_RETURN_RATE * 100,
  };
}
