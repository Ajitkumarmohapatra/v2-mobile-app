import {
  SIP_SETUP_JOURNEY_PARAM,
  parseSipSetupJourneyParam,
} from '@/lib/navigation/flow-step-policy';
import { AppRoute } from '@/lib/routes';
import {
  normalizeInvestmentOrderIdParam,
  sipSetupRoute,
} from '@/lib/wealth/sip-order-route';

export const DEFAULT_EMAIL_SUCCESS_ROUTE: string =
  AppRoute.WealthBankAccountAdd;

export type EmailOtpErrorCode =
  | 'INVALID_OTP'
  | 'OTP_EXPIRED'
  | 'OTP_ALREADY_USED'
  | 'OTP_MAX_ATTEMPTS_EXCEEDED'
  | 'OTP_RATE_LIMIT_EXCEEDED'
  | 'OTP_NOT_FOUND'
  | 'OTP_DELIVERY_FAILED';

export interface EmailOtpFailureState {
  message: string;
  resendNow: boolean;
  requireNewRequest: boolean;
}

const FAILURE_STATES: Record<EmailOtpErrorCode, EmailOtpFailureState> = {
  INVALID_OTP: {
    message: 'Incorrect code: Double-check the email and re-enter.',
    resendNow: false,
    requireNewRequest: false,
  },
  OTP_EXPIRED: {
    message: 'Code expired. Request a fresh one below.',
    resendNow: true,
    requireNewRequest: false,
  },
  OTP_ALREADY_USED: {
    message: 'This code was already used. Request a fresh one.',
    resendNow: true,
    requireNewRequest: false,
  },
  OTP_MAX_ATTEMPTS_EXCEEDED: {
    message: 'Too many wrong tries. Request a new code.',
    resendNow: false,
    requireNewRequest: true,
  },
  OTP_RATE_LIMIT_EXCEEDED: {
    message: 'Too many requests. Please wait before trying again.',
    resendNow: false,
    requireNewRequest: false,
  },
  OTP_NOT_FOUND: {
    message: 'OTP session expired. Request a new code.',
    resendNow: false,
    requireNewRequest: true,
  },
  OTP_DELIVERY_FAILED: {
    message: 'Could not send the code. Please try again.',
    resendNow: false,
    requireNewRequest: false,
  },
};

const DEFAULT_FAILURE: EmailOtpFailureState = {
  message: 'Something went wrong. Please try again.',
  resendNow: false,
  requireNewRequest: false,
};

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * The bank screen this OTP hands off to, rebuilt from the `redirect` it was
 * given.
 *
 * Rebuilt rather than trusted: `redirect` is a query parameter, so it is
 * whatever the address bar says. Only the one destination this step is allowed
 * to continue to is honoured, and only the two parameters that belong to it —
 * the order identity and the run of setup it is part of — are carried across.
 */
export function resolveEmailSuccessRoute(
  redirect: string | string[] | undefined,
): string {
  const value = Array.isArray(redirect) ? redirect[0] : redirect;
  if (!value) return DEFAULT_EMAIL_SUCCESS_ROUTE;

  const [path, query = ''] = value.split('?');
  if (path !== DEFAULT_EMAIL_SUCCESS_ROUTE) return DEFAULT_EMAIL_SUCCESS_ROUTE;

  const search = new URLSearchParams(query);
  const orderId = normalizeInvestmentOrderIdParam(
    search.get('investmentOrderId') ?? undefined,
  );
  const setupJourney = parseSipSetupJourneyParam(
    search.get(SIP_SETUP_JOURNEY_PARAM) ?? undefined,
  );
  return sipSetupRoute(
    DEFAULT_EMAIL_SUCCESS_ROUTE,
    orderId,
    setupJourney,
  ) as string;
}

export function getEmailOtpFailureState(
  code: string | null | undefined,
  fallbackMessage?: string,
): EmailOtpFailureState {
  if (code && code in FAILURE_STATES) {
    return FAILURE_STATES[code as EmailOtpErrorCode];
  }
  return fallbackMessage
    ? { ...DEFAULT_FAILURE, message: fallbackMessage }
    : DEFAULT_FAILURE;
}
