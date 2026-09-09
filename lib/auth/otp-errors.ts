import { errorCopy, getErrorCode } from '@/lib/errors/copy';

export type OtpErrorCode =
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'OTP_ALREADY_USED'
  | 'OTP_MAX_ATTEMPTS_EXCEEDED'
  | 'OTP_RATE_LIMIT_EXCEEDED'
  | 'OTP_NOT_FOUND'
  | 'OTP_DELIVERY_FAILED';

export const OTP_ERROR_COPY: Record<OtpErrorCode, string> = {
  INVALID_OTP: 'Incorrect code: Double-check the SMS and re-enter.',
  OTP_EXPIRED: 'Code expired. Tap resend below to get a fresh one.',
  OTP_ALREADY_USED: 'This code was already used. Request a fresh one.',
  OTP_MAX_ATTEMPTS_EXCEEDED: 'Too many wrong tries. Request a new code.',
  OTP_RATE_LIMIT_EXCEEDED:
    'Too many requests. Please wait a moment and try again.',
  OTP_NOT_FOUND: 'OTP session expired. Go back and request a new code.',
  OTP_DELIVERY_FAILED: 'Could not send the code. Please try again.',
};

const TERMINAL_OTP_CODES = new Set<string>([
  'OTP_EXPIRED',
  'OTP_ALREADY_USED',
  'OTP_MAX_ATTEMPTS_EXCEEDED',
  'OTP_NOT_FOUND',
]);

/** Pull the backend error code off an ApiError, if present. */
export function getOtpErrorCode(error: unknown): OtpErrorCode | null {
  const code = getErrorCode(error);
  return code && code in OTP_ERROR_COPY ? (code as OtpErrorCode) : null;
}

export function isTerminalOtpError(error: unknown): boolean {
  const code = getErrorCode(error);
  return Boolean(code && TERMINAL_OTP_CODES.has(code));
}

export function isMaxAttemptsError(error: unknown): boolean {
  return getErrorCode(error) === 'OTP_MAX_ATTEMPTS_EXCEEDED';
}

export function otpErrorCopy(
  error: unknown,
  fallback?: string,
  api = 'auth/otp/request',
): string {
  return errorCopy(error, { codeCopy: OTP_ERROR_COPY, api, fallback });
}

export function otpRequestFailureCopy(
  raw: string | null | undefined,
  fallback: string,
): string {
  return raw && raw in OTP_ERROR_COPY
    ? OTP_ERROR_COPY[raw as OtpErrorCode]
    : fallback;
}
