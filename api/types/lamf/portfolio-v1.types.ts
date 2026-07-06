import { LenderEnum } from './lender.types';

// Intentionally separate from RtaType (portfolio.types.ts) — v1 backend contract
// only exposes CAMS and KFIN; MFC is not part of the /api/v1/portfolio flow.
export enum RtaV1 {
  CAMS = 'CAMS',
  KFIN = 'KFIN',
}

// V1 fetch status — replaces the OTP1/OTP2 journey model from PortfolioJourneyStatus.
// Backend enum: FetchStatus in src/mf-portfolio/portfolio.types.ts
export enum PortfolioFetchStatus {
  AWAITING_OTP = 'AWAITING_OTP',
  COMPLETED = 'COMPLETED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

export interface PortfolioFetchCurrentStepDto {
  rta: RtaV1;
  otpLength: number;
  maskedMobile: string;
}

export interface PortfolioFetchFailedRtaDto {
  rta: RtaV1;
  reason: string;
}

export interface FetchStepResponseDto {
  status: PortfolioFetchStatus;
  lender: LenderEnum;
  current: PortfolioFetchCurrentStepDto | null;
  completedRtas: RtaV1[];
  failedRtas: PortfolioFetchFailedRtaDto[];
}

export interface SubmitOtpV1RequestDto {
  otp: string;
}

export interface HoldingV1Dto {
  isin: string;
  folioNumber: string;
  schemeName: string;
  units: string; // serialized as string by backend; parse before arithmetic
  nav: string; // serialized as string by backend; parse before arithmetic
  marketValue: string; // serialized as string by backend; parse before arithmetic
  modeOfHolding: string;
  sourceLender: LenderEnum;
  sourceRta: RtaV1;
}

export interface GetPortfolioV1ResponseDto {
  holdings: HoldingV1Dto[];
}
