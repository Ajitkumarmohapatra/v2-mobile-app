export enum LenderEnum {
  BAJAJ = 'BAJAJ',
  DSP_FINANCE = 'DSP_FINANCE',
  SURYODAY = 'SURYODAY',
  GROMO = 'GROMO',
}

export enum Rta {
  CAMS = 'CAMS',
  KFIN = 'KFIN',
}

export enum HoldingMode {
  SINGLE = 'SINGLE',
  ANYONE = 'ANYONE',
  JOINT = 'JOINT',
}

export enum FetchStatus {
  AWAITING_OTP = 'AWAITING_OTP',
  COMPLETED = 'COMPLETED',
  PARTIAL = 'PARTIAL',
  FAILED = 'FAILED',
}

export interface FetchStepCurrent {
  rta: Rta;
  otpLength: number;
  maskedMobile: string;
}

export interface FetchStepResponseDto {
  status: FetchStatus;
  lender: LenderEnum;
  current: FetchStepCurrent | null;
  completedRtas: Rta[];
  failedRtas: { rta: Rta; reason: string }[];
}

export interface SubmitOtpRequestDto {
  otp: string;
}

export interface HoldingDto {
  isin: string;
  folioNumber: string | null;
  schemeCode: string;
  amcCode: string;
  schemeName: string | null;
  amcName: string | null;
  units: string;
  nav: string | null;
  currentMarketValue: string;
  lienEligibleUnits: string;
  isDemat: boolean;
  modeOfHolding: HoldingMode | null;
  provider: LenderEnum;
  rtaType: Rta;
}

export interface GetPortfolioResponseDto {
  holdings: HoldingDto[];
}
