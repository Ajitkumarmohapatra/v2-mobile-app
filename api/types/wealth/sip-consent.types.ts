// SIP-consent OTP. Backend reads the user's mobile/identifier from the
// authenticated session — frontend only sends the SIP being consented to and,
// on verify, the entered OTP plus the requestId returned by trigger.
export interface TriggerSipConsentOtpPayload {
  investmentOrderId: string;
  /**
   * Android SMS Retriever app hash for this install. Backend should put it on
   * the last line of the OTP SMS. Only sent when the module resolved one, so
   * the field is absent on iOS rather than null.
   */
  appHash?: string;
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

/**
 * `GET /investment-order/:id/payment-url` — get-or-create, not create.
 *
 * The same shape the old `POST .../payment` returned, and deliberately still
 * just the URL: core-server mints the link with a 15-minute TTL but publishes
 * neither `expiresAt` nor `createdAt`, so the only clock the client can keep is
 * its own — see `lib/wealth/payment-link.ts`.
 */
export interface PaymentUrlResponse {
  checkoutUrl: string | null;
}

/** Mirrors the persisted FP payment states returned by core-server. */
export enum WealthPaymentStatus {
  CREATED = 'CREATED',
  PENDING = 'PENDING',
  INITIATED = 'INITIATED',
  APPROVED = 'APPROVED',
  SUCCESS = 'SUCCESS',
  FAILED = 'FAILED',
}

export interface PaymentStatusResponse {
  status: WealthPaymentStatus | null;
}
