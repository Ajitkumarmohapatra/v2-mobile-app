import type { ChannelEnum } from '../auth.types';

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
}

export type WealthFrequency = 'daily' | 'monthly';

export type WealthOtpChannel = ChannelEnum;

export interface WealthOtpRequestBase {
  identifier: string;
  channel: WealthOtpChannel;
  source?: string | null;
  referralCode?: string | null;
}

export interface WealthOtpVerifyBase extends WealthOtpRequestBase {
  requestId: string;
  otpCode: string;
}

export enum WealthOrderStatus {
  AMOUNT_SELECTED = 'amount_selected',
  BANK_LINKED = 'bank_linked',
  MANDATE_PENDING = 'mandate_pending',
  CONSENT_PENDING = 'consent_pending',
  CONSENT_VERIFIED = 'consent_verified',
  ORDER_PLACED = 'order_placed',
  ORDER_ACTIVE = 'order_active',
  ORDER_PAUSED = 'order_paused',
  ORDER_CANCELLED = 'order_cancelled',
  ORDER_FAILED = 'order_failed',
}

/** Mirrors `core-server/src/wealth/dto/resume-date.enum.ts`. */
export enum WealthResumeDate {
  THREE_WEEKS = '3_weeks',
  THREE_MONTHS = '3_months',
  INDEFINITE = 'indefinite',
}

/** Mirrors `core-server/src/wealth/providers/fintech-primitives/enums.ts`. */
export enum WealthCancellationCode {
  AMOUNT_NOT_AVAILABLE = 'amount_not_available',
  INVESTMENT_RETURNS_NOT_AS_EXPECTED = 'investment_returns_not_as_expected',
  EXIT_LOAD_NOT_AS_EXPECTED = 'exit_load_not_as_expected',
  SWITCH_TO_OTHER_SCHEME = 'switch_to_other_scheme',
  FUND_MANAGER_CHANGED = 'fund_manager_changed',
  INVESTMENT_GOAL_COMPLETE = 'investment_goal_complete',
  MANDATE_NOT_READY = 'mandate_not_ready',
  INVEST_LATER = 'invest_later',
  CUSTOMER_SUPPORT_NOT_SATISFACTORY = 'customer_support_not_satisfactory',
  AMC_SUPPORT_NOT_SATISFACTORY = 'amc_support_not_satisfactory',
  CUSTOM_REASON = 'custom_reason',
}
