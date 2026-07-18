import type {
  PaginatedResponse,
  WealthFrequency,
  WealthOrderStatus,
} from './shared.types';

export interface HoldingsSummary {
  totalMarketValue: number;
  totalInvestedValue: number;
  gainLossAmount: number;
  gainLossPercentage: number;
}

export interface PortfolioSummaryResponse {
  totalInvestedAmount: number;
  currentMarketValue: number;
  returnsAndLoss: number;
  returnsAndLossPercentage: number;
  cagr: number;
  xirr: number;
  pendingInvestmentAmount: number;
}

export interface InvestmentOrderListItem {
  id: string;
  fundId: string | null;
  isin: string | null;
  status: WealthOrderStatus | string;
  investedValue: number;
  currentMarketValue: number;
  gainsOrLoss: number;
  percentageGainsOrLoss: number;
  fundName: string;
  sipAmount: number;
  frequency: WealthFrequency | string;
  createdAt: string | null;
}

export type InvestmentOrderListResponse =
  PaginatedResponse<InvestmentOrderListItem>;

export interface WealthHolding {
  isin: string;
  schemeName: string;
  investedAmount: number;
  currentMarketValue: number;
  asOn: string;
}

export interface WealthHoldingsResponse {
  holdings: WealthHolding[];
  totalInvestedAmount: number;
  totalCurrentMarketValue: number;
}

/**
 * Asset-class allocation for the home overview donut.
 * ⚠️ MOCKED — `/portfolio/summary` has only totals and `/holdings` is per-fund
 * (no asset class). See api/mocks/wealth-portfolio-allocation.get.md.
 */
export interface PortfolioAllocationItem {
  /** Asset class, e.g. `Stocks`, `FD`, `Gold`, `Others`. */
  label: string;
  /** Share of the portfolio, 0-100. */
  percent: number;
}

export interface PortfolioAllocationResponse {
  allocation: PortfolioAllocationItem[];
  /** Distinct asset-class count shown in the donut centre. */
  typesCount: number;
}
