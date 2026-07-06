import { LenderEnum } from './holdings.types';

export interface FundDto {
  id: string;
  isin: string;
  folioNumber: string | null;
  schemeName: string;
  amcName: string | null;
  provider: string;
  modeOfHolding: string | null;
  nav: number;
  units: number;
  pledgedUnits: number;
  eligibleUnits: number;
  currentMarketValue: number;
  pledgedMarketValue: number;
  eligibleMarketValue: number;
  ltv: Partial<Record<LenderEnum, number>>;
  creditLimit: Partial<Record<LenderEnum, number>>;
  remarks: Partial<Record<LenderEnum, string | null>>;
  fetchedOn: string | null;
}

export interface EligibilitySummaryDto {
  totalEligibleMarketValue: number;
  totalEligibleFunds: number;
  totalCreditLimit: number;
  totalIneligibleMarketValue: number;
  totalIneligibleFunds: number;
}

export interface LenderEligibilitySummaryDto extends EligibilitySummaryDto {
  disbursalTimeMinutes: number;
  recommendationScore: number;
}

export interface UserEligibilitySummaryResponseDto {
  userId: string;
  maxEligibility: number;
  recommendedLender: LenderEnum | null;
  lenderSummary: Partial<Record<LenderEnum, LenderEligibilitySummaryDto>>;
}

export interface EligibilityDetailResponseDto {
  userId: string;
  lastUpdatedOn: string;
  funds: FundDto[];
  summary: UserEligibilitySummaryResponseDto;
}

export type ServiceabilityReasonRecord = Record<string, unknown>;

export interface ServiceabilityLenderDto {
  isServiceable: boolean | null;
  reason: ServiceabilityReasonRecord | null;
}

export interface ServiceabilityResponseDto {
  dsp: ServiceabilityLenderDto;
  bajaj: ServiceabilityLenderDto;
  gromo: ServiceabilityLenderDto;
}
