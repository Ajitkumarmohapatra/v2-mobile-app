import { LenderEnum } from './lender.types';

export enum LenderPortfolioChannel {
  DSP_CAMS_KFIN = 'DSP_CAMS_KFIN',
  DSP_MFC = 'DSP_MFC',
  BAJAJ_MFC = 'BAJAJ_MFC',
}

/**
 * Journey type discriminator — determines which status subset applies.
 */
export enum PortfolioJourneyType {
  FETCH = 'FETCH',
  PLEDGE = 'PLEDGE',
}

export enum PortfolioJourneyStatus {
  // ── Shared ──────────────────────────────────────────────
  INITIATED = 'INITIATED',
  FAILED = 'FAILED',

  // ── Fetch journey ────────────────────────────────────────
  OTP1_PENDING = 'OTP1_PENDING',
  OTP1_VERIFIED = 'OTP1_VERIFIED',
  OTP2_PENDING = 'OTP2_PENDING',
  OTP2_VERIFIED = 'OTP2_VERIFIED',
  REDIRECT_PENDING = 'REDIRECT_PENDING',
  REDIRECT_COMPLETED = 'REDIRECT_COMPLETED',
  IN_PROGRESS = 'IN_PROGRESS',
  COMPLETED = 'COMPLETED',

  // ── Pledge journey ───────────────────────────────────────
  OTP_PENDING = 'OTP_PENDING',
  OTP_VERIFIED = 'OTP_VERIFIED',
  PLEDGE_REQUEST_SENT = 'PLEDGE_REQUEST_SENT',
  PLEDGE_REQUEST_ACK_BY_RTA = 'PLEDGE_REQUEST_ACK_BY_RTA',
  PLEDGED = 'PLEDGED',
  PARTIALLY_PLEDGED = 'PARTIALLY_PLEDGED',
  PARTIALLY_UNPLEDGED = 'PARTIALLY_UNPLEDGED',
  RELEASED = 'RELEASED',
}

export enum PortfolioPledgeJourneyStatus {
  INITIATED = 'INITIATED',
  PLEDGE_REQUEST_SENT = 'PLEDGE_REQUEST_SENT',
  OTP_PENDING = 'OTP_PENDING',
  OTP_VERIFIED = 'OTP_VERIFIED',
  PLEDGE_REQUEST_ACK_BY_RTA = 'PLEDGE_REQUEST_ACK_BY_RTA',
  PLEDGED = 'PLEDGED',
  PARTIALLY_PLEDGED = 'PARTIALLY_PLEDGED',
  PARTIALLY_UNPLEDGED = 'PARTIALLY_UNPLEDGED',
  RELEASED = 'RELEASED',
  FAILED = 'FAILED',
}

export enum RtaType {
  CAMS = 'CAMS',
  KFIN = 'KFIN',
  MFC = 'MFC',
}

// --- Init Fetch DTOs ---
export interface InitPortfolioFetchRequestDto {
  rtaType?: RtaType | null;
  lender?: LenderEnum | null;
}

export interface InitPortfolioFetchResponseDto {
  journeyId: string;
  nextAction: PortfolioJourneyStatus;
  otpRef?: string;
  otpLength?: number;
  maskedMobile?: string;
}

// --- Submit OTP DTOs ---
export interface SubmitOtpRequestDto {
  journeyId: string;
  otp: string;
}

export interface SubmitOtpResponseDto {
  journeyId: string;
  status: PortfolioJourneyStatus;
  nextAction: PortfolioJourneyStatus;
  message?: string;
  otpLength?: number;
  otpRef?: string;
  maskedMobile?: string;
}

// --- GET /portfolio — EligibilityResponseDto (Portfolio V2) ---

export interface EligibilityFundDto {
  id: string;
  /** Pledge row ID for unpledge operations (present only when fund is pledged). */
  portfolioPledgeId?: string | null;
  isin: string;
  folioNumber: string | null;
  schemeName: string;
  amcName: string | null;
  provider: string;
  units: number;
  lienUnits: number;
  lienEligibleUnits: number;
  nav: number;
  currentMarketValue: number;
  lienMarketValue: number;
  lienEligibleMarketValue: number;
  eligibleUnits: number;
  eligibleMarketValue: number;
  creditLimit: number;
  ltv: number;
  reason: string | null;
  modeOfHolding: string | null;
  fetchedOn: string | null;
}

export interface EligibilitySummaryDto {
  totalFunds: number;
  totalMarketValue: number;
  totalEligibleMarketValue: number;
  totalEligibleFunds: number;
  totalIneligibleMarketValue: number;
  totalIneligibleFunds: number;
  totalAvailableCreditLimit: number;
}

export interface EligibilityResponseDto {
  userId: string;
  lastUpdatedOn: string;
  eligibleFunds: EligibilityFundDto[];
  inEligibleFunds: EligibilityFundDto[];
  summary: EligibilitySummaryDto;
}

/** @deprecated Prefer `EligibilityResponseDto` — alias for existing store / screens */
export type PortfolioSummaryDto = EligibilityResponseDto;
/** @deprecated Prefer `EligibilityFundDto` */
export type PortfolioSummaryFundDto = EligibilityFundDto;

// --- Pledge Init / Submit DTOs ---

export interface PledgeInitResponseDto {
  journeyId: string;
  nextAction: PortfolioJourneyStatus;
  otpRef?: string;
  otpLength?: number;
  maskedMobile?: string;
}

export interface PledgeSubmitOtpRequestDto {
  journeyId: string;
  otp: string;
}

export interface PledgeSubmitOtpResponseDto {
  journeyId: string;
  status: PortfolioJourneyStatus;
  nextAction: PortfolioJourneyStatus;
  message?: string;
}

// --- Unpledge DTOs ---

export type UnpledgeType = 'COMPLETE' | 'PARTIAL';

export interface UnpledgeItemRequestDto {
  portfolioPledgeId: string;
  unitsToUnpledge: number;
}

export interface UnpledgeRequestDto {
  items: UnpledgeItemRequestDto[];
}

export interface UnpledgeLoanSummaryDto {
  loanId: string;
  status: string;
  sanctionAmount: number;
  availableAmount: number;
  principalOutstandingAmount: number;
  chargesDue: number;
  totalOutstandingAmount: number;
  interestRate: number;
}

export interface UnpledgePreviewItemDto {
  portfolioPledgeId: string;
  portfolioHoldingId: string;
  isin: string;
  folioNumber: string;
  schemeName: string;
  confirmedUnits: number;
  releasedUnits: number;
  availableReleasableUnits: number;
  requestedUnitsToUnpledge: number;
  remainingUnitsAfterRelease: number;
  nav: number;
  requestedReleaseAmount: number;
}

export interface UnpledgePreviewResponseDto {
  loanId: string;
  unpledgeType: UnpledgeType;
  loanSummary: UnpledgeLoanSummaryDto;
  items: UnpledgePreviewItemDto[];
  totalRequestedUnits: number;
  totalRequestedAmount: number;
}

export interface UnpledgeSubmitFailureDto {
  portfolioPledgeId: string;
  reason: string;
}

export interface UnpledgeSubmitResponseDto {
  success: boolean;
  requestIds: string[];
  unpledgeType: UnpledgeType;
  message: string;
  failures: UnpledgeSubmitFailureDto[];
}
