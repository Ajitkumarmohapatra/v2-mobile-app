import { errorCopy, getErrorCode } from '@/lib/errors/copy';
import type { GoogleVerifyFailureReason } from './google-email-verify';

/** Error codes core-server returns from `auth/email/google/verify`. */
export type GoogleEmailErrorCode =
  | 'INVALID_GOOGLE_TOKEN'
  | 'GOOGLE_EMAIL_NOT_VERIFIED'
  | 'EMAIL_ALREADY_IN_USE'
  | 'GOOGLE_EMAIL_MISMATCH'
  | 'GOOGLE_AUTH_CONFIGURATION_ERROR';

/**
 * Copy is mapped from the code, never taken from the backend's own message —
 * the raw text can be an internal validation string and must not leak.
 */
export const GOOGLE_EMAIL_ERROR_COPY: Record<GoogleEmailErrorCode, string> = {
  INVALID_GOOGLE_TOKEN:
    "We couldn't confirm that Google account. Try again, or verify with an OTP.",
  GOOGLE_EMAIL_NOT_VERIFIED:
    "Google hasn't verified that address. Verify with an OTP instead.",
  EMAIL_ALREADY_IN_USE:
    'This email is already linked to another BlinkMoney account.',
  GOOGLE_EMAIL_MISMATCH:
    'Your account already has a different verified email. Verify with an OTP instead.',
  GOOGLE_AUTH_CONFIGURATION_ERROR:
    "Google verification isn't available right now. Please verify with an OTP.",
};

/** Copy for a failure that happened on the device, before any request. */
const NATIVE_FAILURE_COPY: Record<
  Exclude<GoogleVerifyFailureReason, 'cancelled' | 'in_progress'>,
  string
> = {
  unavailable:
    "Google isn't available on this device. Please verify with an OTP.",
  // Config fault, not a transient one — never invite a retry that cannot work.
  misconfigured:
    "Google verification isn't set up for this app version. Please verify with an OTP.",
  failed: "We couldn't open Google sign-in. Try again, or verify with an OTP.",
};

export function getGoogleEmailErrorCode(
  error: unknown,
): GoogleEmailErrorCode | null {
  const code = getErrorCode(error);
  return code && code in GOOGLE_EMAIL_ERROR_COPY
    ? (code as GoogleEmailErrorCode)
    : null;
}

export function googleEmailErrorCopy(error: unknown): string {
  return errorCopy(error, {
    codeCopy: GOOGLE_EMAIL_ERROR_COPY,
    api: 'auth/email/google/verify',
    fallback:
      "We couldn't verify with Google. Try again, or verify with an OTP.",
  });
}

/**
 * Copy for a device-side failure. `cancelled` and `in_progress` return null:
 * dismissing the picker is a normal action, not something to apologise for.
 */
export function googleNativeFailureCopy(
  reason: GoogleVerifyFailureReason,
): string | null {
  if (reason === 'cancelled' || reason === 'in_progress') return null;
  return NATIVE_FAILURE_COPY[reason];
}
