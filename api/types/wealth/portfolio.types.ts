import type {
  PaginatedResponse,
  WealthFrequency,
  WealthOrderStatus,
} from './shared.types';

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
  goal: string | null;
  investedAmount: number | null;
  currentValue: number | null;
}

export interface UnattributedHoldingValue {
  investedAmount: number;
  currentValue: number;
}

export interface InvestmentOrderListResponse extends PaginatedResponse<InvestmentOrderListItem> {
  other: UnattributedHoldingValue | null;
}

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
