import type { HoldingsSummary } from './portfolio.types';
import type {
  WealthCancellationCode,
  WealthFrequency,
  WealthOrderStatus,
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
  frequency: WealthFrequency | string | null;
  systematic: boolean;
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
  frequency: WealthFrequency | string | null;
  systematic: boolean;
  nextInstallmentDate: string | null;
  unitsAllocationDate: string | null;
  status: WealthOrderStatus | string;
  holdings: HoldingsSummary;
  bankId: string | null;
  /** Free-text goal this SIP is being made towards. Null on older orders. */
  goal: string | null;
}

export interface CancelInvestmentOrderPayload {
  cancellationCode?: WealthCancellationCode;
  /**
   * Free text the user typed for `custom_reason`.
   *
   * Core-server forwards it to the provider only when the code resolves to
   * `custom_reason`, and sending it without a code makes `custom_reason` the
   * code. It sanitises and truncates server-side; sending `custom_reason` with
   * nothing here falls back to `invest_later`.
   */
  customReason?: string;
}

export interface CancelInvestmentOrderResponse {
  success: boolean;
  message?: string;
}
