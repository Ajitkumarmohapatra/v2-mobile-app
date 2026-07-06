// SIP-consent OTP. Backend reads the user's mobile/identifier from the
// authenticated session — frontend only sends the SIP being consented to and,
// on verify, the entered OTP plus the requestId returned by trigger.
export interface TriggerSipConsentOtpPayload {
  investmentOrderId: string;
}

export interface TriggerSipConsentOtpResponse {
  success: boolean;
  requestId: string;
}

export interface VerifySipConsentOtpPayload {
  investmentOrderId: string;
  otpCode: string;
  requestId: string;
}

export interface VerifySipConsentOtpResponse {
  success: boolean;
  alreadyVerified?: boolean;
}

export interface PaymentUrlResponse {
  checkoutUrl: string | null;
  upiUrl: string | null;
}

export interface PaymentStatusResponse {
  status: string | null;
}
