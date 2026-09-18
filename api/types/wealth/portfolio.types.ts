import type {
  PaginatedResponse,
  WealthFrequency,
  WealthOrderStatus,
} from './shared.types';

export interface PortfolioSummaryResponse {
  /**
   * Since the purchase ledger (core-server `4a0e63a`) this already includes
   * money debited but not yet allotted — `investedIncludesPending` says so.
   * Older builds report allotted money only and the app adds the pending
   * amount itself.
   */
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
  /** Ledger build: every debit that has not been allotted, itemised. */
  pendingInvestments?: PendingInvestment[];
  /** Ledger build: debited money whose purchase then failed and is coming back. */
  refundPendingAmount?: number;
  refundPendingPayments?: RefundPendingPayment[];
  /** True when `totalInvestedAmount` / `currentMarketValue` already include pending money. */
  investedIncludesPending?: boolean;
}

/** One debit in transit, as `GET /portfolio/summary` itemises it since the ledger. */
export interface PendingInvestment {
  /** The purchase id — the same id the transactions list uses for the row. */
  purchaseId: string;
  investmentOrderId: string | null;
  amount: number;
  /** ISO instant of the debit, else the day the installment was due. */
  debitedOn: string | null;
  fundId: string | null;
  fundName: string | null;
  isin: string | null;
  orderKind: 'sip' | 'lumpsum' | string;
  frequency: 'daily' | 'monthly' | string | null;
  expectedAllotmentAt: string | null;
}

export interface RefundPendingPayment extends PendingInvestment {
  failedOn: string | null;
  /** Backend-authored reason, the same text the transaction detail shows. */
  failureReason: string | null;
}

export type GrowOrderState =
  | 'stopped'
  | 'not_collecting'
  | 'starts'
  | 'needs_you'
  | 'under_review'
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
  /**
   * The fund's display alias ("InstaGrowth Fund Basket"), once the list carries
   * it. Until then the app reads `GET /wealth/funds` for the same string, so a
   * backend that sends this field — null included — spares the home screen
   * that read.
   */
  fundAlias?: string | null;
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
  /** Ledger build: debited money for this order whose purchase failed and is coming back. */
  refundPendingAmount?: number;
  /** Ledger build: the recorded first allotment, else the expected one, else null. */
  firstAllotmentAt?: string | null;
  /** True when `investedAmount` / `currentValue` already include `pendingAmount`. */
  valueIncludesPending?: boolean;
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
  /** Ledger build: money in transit, already inside both totals. */
  pendingInvestmentAmount?: number;
}

export interface PortfolioAllocationItem {
  label: string;
  percent: number;
}

export interface PortfolioAllocationResponse {
  allocation: PortfolioAllocationItem[];
  typesCount: number;
}
