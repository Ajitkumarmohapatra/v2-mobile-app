import { ApiError } from '@/api/errors';

export type OtpErrorCode =
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'OTP_ALREADY_USED'
  | 'OTP_MAX_ATTEMPTS_EXCEEDED'
  | 'OTP_RATE_LIMIT_EXCEEDED'
  | 'OTP_NOT_FOUND'
  | 'OTP_DELIVERY_FAILED';

const OTP_ERROR_COPY: Record<OtpErrorCode, string> = {
  INVALID_OTP: 'Incorrect code: Double-check the SMS and re-enter.',
  OTP_EXPIRED: 'Code expired. Tap resend below to get a fresh one.',
  OTP_ALREADY_USED: 'This code was already used. Request a fresh one.',
  OTP_MAX_ATTEMPTS_EXCEEDED: 'Too many wrong tries. Request a new code.',
  OTP_RATE_LIMIT_EXCEEDED:
    'Too many requests. Please wait a moment and try again.',
  OTP_NOT_FOUND: 'OTP session expired. Go back and request a new code.',
  OTP_DELIVERY_FAILED: 'Could not send the code. Please try again.',
};

const DEFAULT_OTP_COPY = 'Something went wrong. Please try again.';

/** Pull the backend error code off an ApiError, if present. */
export function getOtpErrorCode(error: unknown): OtpErrorCode | null {
  if (error instanceof ApiError && error.errorCode) {
    return error.errorCode as OtpErrorCode;
  }
  return null;
}

/**
 * Friendly copy for an OTP failure. Prefers the typed code; falls back to the
 * backend message (already human-readable for `/otp/request`), then a default.
 */
export function otpErrorCopy(error: unknown, fallback?: string): string {
  const code = getOtpErrorCode(error);
  if (code && code in OTP_ERROR_COPY) return OTP_ERROR_COPY[code];
  if (error instanceof ApiError && error.message) return error.message;
  return fallback ?? DEFAULT_OTP_COPY;
}
