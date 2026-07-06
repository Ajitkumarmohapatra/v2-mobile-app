export interface RedemptionInfoItem {
  fundId: string;
  maxRedemptionAmount: number;
}

export type RedemptionInfoResponse = RedemptionInfoItem[];

export interface TriggerRedemptionPayload {
  fundId: string;
  amount: number;
}

export interface TriggerRedemptionResponse {
  success: boolean;
  requestId: string | null;
  reason: string | null;
  ordersCreated: number;
}

export interface VerifyRedemptionConsentOtpPayload {
  requestId: string;
  otpCode: string;
}

export interface VerifyRedemptionConsentOtpResponse {
  success: true;
  /** Number of redemption orders, grouped by outcome. */
  submitted: number;
  consentPending: number;
  failed: number;
}
