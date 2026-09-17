import type { InvestmentOrderListItem } from '../../api/types/wealth/portfolio.types';
import { isCollectingOrder } from './grow-dashboard-model';

/**
 * The "If you keep this up" calculator, as the design specifies it.
 *
 * A flat assumed market rate, never the user's own short-run return:
 * annualising a few days of NAV movement produces nonsense. Holdings compound
 * yearly; the instalment stream is a monthly annuity-due at the nominal
 * monthly rate. A daily SIP is 30.4 instalments a month.
 */
export const GROW_RETURN_RATE = 0.12;
export const GROW_PROJECTION_YEARS = [1, 3, 5] as const;
export const DAILY_DEBITS_PER_MONTH = 30.4;

export type ProjectionOrder = Pick<
  InvestmentOrderListItem,
  | 'sipAmount'
  | 'frequency'
  | 'systematic'
  | 'status'
  | 'cancellation'
  | 'orderState'
>;

export type ProjectionCadence = 'daily' | 'monthly';

/** The what-if slider's range for a cadence: [min, max, step] in rupees. */
export const PROJECTION_SLIDER_RANGE: Record<
  ProjectionCadence,
  readonly [number, number, number]
> = {
  daily: [50, 1000, 50],
  monthly: [500, 25000, 500],
};

/**
 * What the slider adjusts. The design has one plan per case; a portfolio can
 * hold several, so the slider owns one cadence — daily when any daily SIP is
 * collecting, otherwise monthly — at the sum of that cadence's instalments,
 * and the other cadence rides along unchanged in `fixedMonthly`.
 */
export interface ProjectionPlan {
  cadence: ProjectionCadence;
  /** Σ instalments of `cadence`, the slider's starting value. */
  amount: number;
  /** Monthly contribution from every other collecting SIP, not on the slider. */
  fixedMonthly: number;
}

function collectingSips(orders: readonly ProjectionOrder[]): ProjectionOrder[] {
  return orders.filter(
    (order) =>
      order.systematic &&
      isCollectingOrder(order) &&
      Number.isFinite(order.sipAmount) &&
      order.sipAmount > 0,
  );
}

function cadenceOf(order: ProjectionOrder): ProjectionCadence | null {
  const frequency = order.frequency?.toLowerCase();
  if (frequency === 'daily') return 'daily';
  if (frequency === 'monthly') return 'monthly';
  return null;
}

/** Rupees a month for one instalment amount at a cadence. */
export function monthlyFor(cadence: ProjectionCadence, amount: number): number {
  return cadence === 'daily' ? amount * DAILY_DEBITS_PER_MONTH : amount;
}

/** Null when nothing is collecting — the calculator then projects holdings only. */
export function projectionPlan(
  orders: readonly ProjectionOrder[],
): ProjectionPlan | null {
  const sips = collectingSips(orders);
  const sum = (cadence: ProjectionCadence) =>
    sips
      .filter((order) => cadenceOf(order) === cadence)
      .reduce((total, order) => total + order.sipAmount, 0);
  const daily = sum('daily');
  const monthly = sum('monthly');
  if (daily > 0) {
    return { cadence: 'daily', amount: daily, fixedMonthly: monthly };
  }
  if (monthly > 0)
    return { cadence: 'monthly', amount: monthly, fixedMonthly: 0 };
  return null;
}

/** Design formula: holdings × 1.12^y + monthly annuity-due at 12%/12. */
export function futureValue(
  holdings: number,
  monthly: number,
  years: number,
): number {
  const i = GROW_RETURN_RATE / 12;
  const n = years * 12;
  const grown = holdings * (1 + GROW_RETURN_RATE) ** years;
  const stream = monthly ? monthly * (((1 + i) ** n - 1) / i) * (1 + i) : 0;
  return grown + stream;
}

export interface ProjectionEstimate {
  years: number;
  monthly: number;
  /** Holdings today plus every instalment over the period. */
  put: number;
  growth: number;
  total: number;
}

export function projectPortfolio(
  holdings: number,
  monthly: number,
  years: number,
): ProjectionEstimate {
  const total = futureValue(holdings, monthly, years);
  const put = holdings + monthly * 12 * years;
  return { years, monthly, put, growth: total - put, total };
}

export interface PortfolioProjection {
  currentValue: number;
  plan: ProjectionPlan | null;
}

export function buildPortfolioProjection(
  currentValue: number,
  orders: readonly ProjectionOrder[],
): PortfolioProjection {
  return { currentValue, plan: projectionPlan(orders) };
}

/** The estimate for a chosen instalment on the plan's cadence. */
export function estimateFor(
  projection: PortfolioProjection,
  years: number,
  instalment?: number,
): ProjectionEstimate {
  const plan = projection.plan;
  const monthly = plan
    ? monthlyFor(plan.cadence, instalment ?? plan.amount) + plan.fixedMonthly
    : 0;
  return projectPortfolio(projection.currentValue, monthly, years);
}
