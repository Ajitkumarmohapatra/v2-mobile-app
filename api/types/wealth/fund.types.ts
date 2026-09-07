export interface AmountRange {
  minAmount: number;
  maxAmount: number;
}

export interface InvestmentAmountRange extends AmountRange {
  amountOptions: number[];
  recommendedAmount: number;
}

/** SIP limits for one frequency (daily / monthly). */
export interface SipFrequencyLimits extends InvestmentAmountRange {
  allowed?: boolean;
  allowedDates?: number[];
}

export interface InvestmentLimits {
  lumpsum?: InvestmentAmountRange & {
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

export interface FundManager {
  name: string;
  bio: string;
  /** Years of experience. Absent for many curated sheets. */
  yearsExp: number | null;
}

export interface FundAllocation {
  /** Percentage points, 0–100. */
  equityPercent: number;
  /** Percentage points, 0–100. */
  debtPercent: number;
}

/**
 * Raw `GET /api/v1/wealth/funds/:isin/details` body.
 *
 * The backend returns the curated `funds.in_depth_details` JSONB column
 * unvalidated, so every field here is modelled as it can actually arrive —
 * missing, null or malformed. Never consume this directly; run it through
 * `normalizeFundInDepth` first.
 */
export interface FundInDepthDetailsResponse {
  isin?: string | null;
  summary?: {
    title?: string | null;
    category?: string | null;
    riskProfile?: string | null;
    returns?: string | null;
    returnsSuffix?: string | null;
  } | null;
  about?: string | null;
  manager?: {
    name?: string | null;
    bio?: string | null;
    yearsExp?: number | null;
  } | null;
  stats?: FundFact[] | null;
  allocation?: {
    equityPercent?: number | null;
    debtPercent?: number | null;
  } | null;
  holdings?: FundHoldingItem[] | null;
  details?: FundFact[] | null;
}

/**
 * Validated view model for the fund-details screen.
 *
 * Required fields are guaranteed non-empty. Optional sections are `null` when
 * the fact sheet omits them — the UI hides those sections rather than filling
 * them in. Arrays are always arrays: `[]` means "known empty", not "missing".
 */
export interface FundInDepthDetails {
  isin: string;
  summary: {
    title: string;
    category: string;
    riskProfile: string;
    /** Rendered verbatim, e.g. `~14%`. Never reformatted or suffixed. */
    returns: string;
    returnsSuffix: string | null;
  };
  about: string;
  manager: FundManager | null;
  /** Overview tab stat cards. Labels are arbitrary and not unique. */
  stats: FundFact[];
  /** Null when absent or outside 0–100 — an unchartable allocation. */
  allocation: FundAllocation | null;
  /** Holdings tab — top holdings, weights pre-formatted by the backend. */
  holdings: FundHoldingItem[];
  /** Details tab — fact sheet rows. Labels are arbitrary and not unique. */
  details: FundFact[];
}

export interface FundDetailsResponse {
  /** Legacy internal id if ever returned; prefer `fundId` for orders. */
  id?: string;
  /** Product identifier from the API — must be sent as upsert `fundId`. */
  fundId: string;
  schemeName: string;
  fundName: string;
  /** Display-only basket name; empty when the fund has none configured. */
  alias: string;
  isin: string;
  planType: string;
  isActive: boolean;
  investmentLimits: InvestmentLimits;
  allocation?: AllocationItem[] | null;
}
