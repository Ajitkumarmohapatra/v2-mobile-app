import { AppRoute } from '@/lib/routes';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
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

export function resolveEmailSuccessRoute(
  redirect: string | string[] | undefined,
): string {
  const value = Array.isArray(redirect) ? redirect[0] : redirect;
  if (!value) return DEFAULT_EMAIL_SUCCESS_ROUTE;

  const [path, query = ''] = value.split('?');
  if (path !== DEFAULT_EMAIL_SUCCESS_ROUTE) return DEFAULT_EMAIL_SUCCESS_ROUTE;

  const orderId = normalizeInvestmentOrderIdParam(
    new URLSearchParams(query).get('investmentOrderId') ?? undefined,
  );
  return sipInvestmentOrderRoute(
    DEFAULT_EMAIL_SUCCESS_ROUTE,
    orderId,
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
