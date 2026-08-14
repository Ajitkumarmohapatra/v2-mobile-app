/**
 * Structured API-failure logging for PostHog (and every other analytics sink).
 *
 * Fires a single `api_error` event carrying enough context to debug a failure
 * from the PostHog dashboard without local logs: which API, which flow/screen,
 * the backend error code + HTTP status. Raw messages are never sent because
 * providers may include user data in an otherwise ordinary error string.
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
  /**
   * A diagnostic the *client* wrote, e.g. which fields a response arrived with.
   *
   * Deliberately not the error's own message: a backend or provider string can
   * carry user data, which is why `normalize` replaces it. This is the seam for
   * detail the caller knows is safe, and without it every failure reaches the
   * dashboard as "API request failed" — enough to count failures, never enough
   * to tell a rejected response from a dropped one.
   */
  detail?: string;
}

/** Long enough for a field list, short enough to never carry a payload. */
const MAX_DETAIL_LENGTH = 200;

interface NormalizedError {
  errorCode?: string;
  status?: number;
  message: string;
}

function sanitizeSafePayload(
  payload: AnalyticsParams | undefined,
): AnalyticsParams {
  if (!payload) return {};
  return Object.fromEntries(
    Object.entries(payload).filter(([key, value]) => {
      if (typeof value === 'boolean') return true;
      if (typeof value !== 'number' || !Number.isFinite(value)) return false;
      return /count|attempt|remaining|failure/i.test(key);
    }),
  );
}

function normalize(error: unknown): NormalizedError {
  if (error instanceof ApiError) {
    return {
      errorCode: error.errorCode,
      status: error.status,
      message: 'API request failed',
    };
  }
  if (error instanceof Error) return { message: 'Unexpected client error' };
  return { message: 'Unknown error' };
}

/**
 * Log a failed API call with full flow context. Safe to call from hook
 * `onError` handlers, service catches, or store actions.
 */
export function logApiError(error: unknown, ctx: ApiErrorContext): void {
  const { errorCode, status, message } = normalize(error);
  const safePayload = sanitizeSafePayload(ctx.safePayload);

  logEvent(ANALYTICS_EVENT_NAMES.API_ERROR, {
    api: ctx.api,
    flow: ctx.flow,
    screen: ctx.screen ?? null,
    action: ctx.action ?? null,
    error_code: errorCode ?? null,
    status: status ?? null,
    message,
    detail: ctx.detail ? ctx.detail.slice(0, MAX_DETAIL_LENGTH) : null,
    ...safePayload,
  });

  // Logged in every environment, with the resolved context inline. Previously
  // this was __DEV__-only and passed the bare error, so a failure whose detail
  // lived in `safePayload`/`detail` printed as a bare label and nothing else.
  logError(`[api_error] ${ctx.flow}/${ctx.api}`, {
    screen: ctx.screen,
    action: ctx.action,
    error_code: errorCode,
    status,
    detail: ctx.detail,
    ...safePayload,
    error,
  });
}
