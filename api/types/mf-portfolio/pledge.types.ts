import { LenderEnum, Rta } from './holdings.types';

export enum MfPortfolioPledgeStatus {
  INITIATED = 'INITIATED',
  PLEDGE_REQUEST_SENT = 'PLEDGE_REQUEST_SENT',
  OTP_PENDING = 'OTP_PENDING',
  OTP_VERIFIED = 'OTP_VERIFIED',
  ACK_BY_RTA = 'ACK_BY_RTA',
  PLEDGED = 'PLEDGED',
  PARTIALLY_UNPLEDGED = 'PARTIALLY_UNPLEDGED',
  RELEASED = 'RELEASED',
  FAILED = 'FAILED',
}

export interface PledgeSelectionItemDto {
  portfolioHoldingId: string;
  units: number;
}

export interface SelectPledgesRequestDto {
  selections: PledgeSelectionItemDto[];
}

export interface VerifyPledgeOtpRequestDto {
  otp: string;
}

export interface PledgeSummaryDto {
  pledgeId: string;
  portfolioHoldingId: string;
  isin: string;
  folioNumber: string;
  schemeName: string;
  requestedUnits: string;
  confirmedUnits: string;
  releasedUnits: string;
  activePledgedUnits: string;
  status: MfPortfolioPledgeStatus;
  lender: LenderEnum;
  rtaType: Rta;
  nav: string;
  pledgeValue: string;
}

export interface ListPledgesResponseDto {
  loanId: string;
  pledges: PledgeSummaryDto[];
}

export interface InitPledgeResponseDto {
  loanId: string;
  clientRefNo: string;
  otpLength: number;
  maskedMobile: string;
  rtaType: Rta;
}

export interface VerifyPledgeResponseDto {
  loanId: string;
  pledges: PledgeSummaryDto[];
  overallStatus: MfPortfolioPledgeStatus;
}

export interface PledgeStatusResponseDto {
  loanId: string;
  pledges: PledgeSummaryDto[];
  overallStatus: MfPortfolioPledgeStatus;
}
