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
  fundName: string;
  sipAmount: number;
  frequency: WealthFrequency | string | null;
  systematic: boolean;
  createdAt: string | null;
  /**
   * Free-text goal this SIP is being made towards — the chip label the create
   * flow sent, emoji included. Null on older orders, and null whenever the list
   * endpoint omits the column: the goal chip is then simply not drawn. Never
   * substituted with a default goal, which would attribute a saving to
   * something the user never chose.
   */
  goal: string | null;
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

export interface PortfolioAllocationItem {
  label: string;
  percent: number;
}

export interface PortfolioAllocationResponse {
  allocation: PortfolioAllocationItem[];
  typesCount: number;
}
