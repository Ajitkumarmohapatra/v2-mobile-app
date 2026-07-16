/**
 * Structured API-failure logging for PostHog (and every other analytics sink).
 *
 * Fires a single `api_error` event carrying enough context to debug a failure
 * from the PostHog dashboard without local logs: which API, which flow/screen,
 * the backend error code + HTTP status, and the (safe) message.
 *
 * NEVER pass raw PII (mobile, email, PAN, tokens). Callers summarise payloads
 * into non-identifying flags before handing them to `safePayload`.
 */
import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import type { AnalyticsParams } from '@/analytics/types';
import { ApiError } from '@/api/errors';
import { logError } from '@/lib/observability/logging';

export interface ApiErrorContext {
  /** Endpoint or logical API name, e.g. `auth/otp/verify`. */
  api: string;
  /** Flow the call belongs to, e.g. `signup_mobile_verify`. */
  flow: string;
  /** Screen/step within the flow, e.g. `otp`. */
  screen?: string;
  /** User action that triggered the call, e.g. `verify` | `request` | `resend`. */
  action?: string;
  /** Non-identifying payload summary (flags/counts only — no PII). */
  safePayload?: AnalyticsParams;
}

interface NormalizedError {
  errorCode?: string;
  status?: number;
  message: string;
}

function normalize(error: unknown): NormalizedError {
  if (error instanceof ApiError) {
    return {
      errorCode: error.errorCode,
      status: error.status,
      message: error.message,
    };
  }
  if (error instanceof Error) return { message: error.message };
  return { message: typeof error === 'string' ? error : 'Unknown error' };
}

/**
 * Log a failed API call with full flow context. Safe to call from hook
 * `onError` handlers, service catches, or store actions.
 */
export function logApiError(error: unknown, ctx: ApiErrorContext): void {
  const { errorCode, status, message } = normalize(error);

  logEvent(ANALYTICS_EVENT_NAMES.API_ERROR, {
    api: ctx.api,
    flow: ctx.flow,
    screen: ctx.screen ?? null,
    action: ctx.action ?? null,
    error_code: errorCode ?? null,
    status: status ?? null,
    message,
    ...ctx.safePayload,
  });

  if (__DEV__) logError(`[api_error] ${ctx.flow}/${ctx.api}`, error);
}
