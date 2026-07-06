export interface AmountRange {
  minAmount: number;
  maxAmount: number;
}

/** SIP limits for one frequency (daily / monthly). */
export interface SipFrequencyLimits extends AmountRange {
  allowedDates?: number[];
  amountOptions?: number[];
}

export interface InvestmentLimits {
  lumpsum?: {
    minAmount: number;
    maxAmount: number;
    additionalInvestment?: AmountRange;
  };
  sip?: {
    daily?: SipFrequencyLimits;
    monthly?: SipFrequencyLimits;
  };
  withdrawal?: AmountRange;
}

export interface AllocationItem {
  type: string;
  percentage: number;
}

/**
 * One row from `GET /api/v1/wealth/funds` — aligns with `FundSchemePlanResponseDto`.
 * Use **`fundId`** (e.g. `FND10000001`) as `fundId` on `POST …/wealth/investment-order`, not ISIN.
 */
export interface FundDetailsResponse {
  /** Legacy internal id if ever returned; prefer `fundId` for orders. */
  id?: string;
  /** Product identifier from the API — must be sent as upsert `fundId`. */
  fundId: string;
  schemeName: string;
  fundName: string;
  isin: string;
  planType: string;
  isActive: boolean;
  investmentLimits: InvestmentLimits;
  allocation?: AllocationItem[] | null;
}
