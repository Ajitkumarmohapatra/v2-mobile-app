import type { HoldingsSummary } from './portfolio.types';
import type {
  WealthCancellationCode,
  WealthFrequency,
  WealthOrderStatus,
  WealthOtpVerifyBase,
  WealthResumeDate,
} from './shared.types';

export interface UpsertInvestmentOrderPayload {
  investmentOrderId?: string | null;
  fundId: string;
  amount?: number | null;
  bankId?: string | null;
  frequency?: WealthFrequency | null;
  startDate?: string | null;
  systematic?: boolean | null;
  /** Free-text goal this SIP is being made towards. */
  goal?: string | null;
}

export interface UpsertInvestmentOrderResponse {
  investmentOrderId: string;
  fundId?: string | null;
  amount: number;
  frequency: WealthFrequency | string;
  startDate: string | null;
  bankId: string | null;
  goal: string | null;
  resumedFromInvestmentOrderId?: string | null;
}

export interface InvestmentOrderDetailsResponse {
  investmentOrderId: string;
  fundId: string | null;
  isin: string | null;
  fundName: string;
  startDate: string | null;
  amount: number;
  frequency: WealthFrequency | string;
  nextInstallmentDate: string | null;
  status: WealthOrderStatus | string;
  holdings: HoldingsSummary;
  bankId: string | null;
  /** Free-text goal this SIP is being made towards. Null on older orders. */
  goal: string | null;
}

export interface PauseSipInitiateResponse {
  success: boolean;
  requestId: string;
  message?: string;
}

export interface PauseSipConfirmPayload extends WealthOtpVerifyBase {
  resumeDate: WealthResumeDate;
}

export interface PauseSipConfirmResponse {
  success: boolean;
  message?: string;
}

export interface ResumeSipResponse {
  investmentOrderId: string;
  amount?: number;
  frequency?: WealthFrequency | string;
  startDate?: string | null;
  bankId?: string | null;
  resumedFromInvestmentOrderId?: string | null;
}

export interface CancelInvestmentOrderPayload {
  cancellationCode?: WealthCancellationCode;
}

export interface CancelInvestmentOrderResponse {
  success: boolean;
  message?: string;
}
