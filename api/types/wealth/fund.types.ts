export interface AmountRange {
  minAmount: number;
  maxAmount: number;
}

/** SIP limits for one frequency (daily / monthly). */
export interface SipFrequencyLimits extends AmountRange {
  allowed?: boolean;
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
/** Label/value row used across the fund-details tabs. */
export interface FundFact {
  label: string;
  value: string;
}

export interface FundHoldingItem {
  name: string;
  /** Formatted weight, e.g. `8.2%`. */
  percent: string;
}

/**
 * In-depth details for a single fund.
 * ⚠️ MOCKED — no backend endpoint. `GET /wealth/funds` returns only a basic
 * array; there is no per-fund detail API. See api/mocks/wealth-fund-details.get.md.
 */
export interface FundInDepthDetails {
  isin: string;
  summary: {
    title: string;
    category: string;
    riskProfile: string;
    /** e.g. `~14%`. */
    returns: string;
    returnsSuffix: string;
  };
  about: string;
  manager: {
    name: string;
    bio: string;
    yearsExp: number;
  };
  /** Overview tab stat cards (fund house, category, min SIP, exit load). */
  stats: FundFact[];
  allocation: {
    equityPercent: number;
    debtPercent: number;
  };
  /** Holdings tab — top holdings. */
  holdings: FundHoldingItem[];
  /** Details tab — full fact sheet rows. */
  details: FundFact[];
}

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
