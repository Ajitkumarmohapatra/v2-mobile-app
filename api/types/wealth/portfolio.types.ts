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
  pendingPayments?: PendingPayment[];
  earliestExpectedAllotmentAt?: string | null;
  failedInvestmentAmount?: number;
  failedPayments?: FailedPayment[];
  withdrawalsInProgress?: WithdrawalInProgress[];
}

export type GrowOrderState =
  | 'stopped'
  | 'not_collecting'
  | 'starts'
  | 'needs_you'
  | 'getting_invested'
  | 'invested'
  | 'active';
export interface OrderCancellation {
  source: 'user' | 'bank' | 'plan';
  at: string | null;
  code: string | null;
}
export interface PendingPayment {
  transactionId: string;
  investmentOrderId: string | null;
  orderKind: 'daily' | 'monthly' | 'lumpsum' | 'sip' | null;
  amount: number;
  debitedOn: string | null;
  expectedAllotmentAt: string | null;
  latestAllotmentAt: string | null;
  late: boolean;
}
export interface FailedPayment {
  transactionId: string;
  investmentOrderId: string | null;
  amount: number;
  failedOn: string | null;
  code: 'insufficient_funds' | 'mandate_cancelled' | 'other';
  retryable: boolean;
  reason?: string | null;
}
export interface WithdrawalInProgress {
  redemptionOrderId: string;
  transactionId: string | null;
  amount: number;
  requestedOn: string | null;
  stage: 'requested' | 'sold' | 'credited';
  expectedCreditOn: string | null;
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
  startDate?: string | null;
  nextInstallmentDate?: string | null;
  pendingAmount?: number;
  allottedCount?: number;
  failedCount?: number;
  cancellation?: OrderCancellation | null;
  orderState?: GrowOrderState | null;
  earliestExpectedAllotmentAt?: string | null;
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
