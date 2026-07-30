import {
  ApiError,
  NetworkError,
  RateLimitError,
  TimeoutError,
} from '@/api/errors';

export const GENERIC_ERROR_COPY = 'Something went wrong. Please try again.';

export const OFFLINE_COPY =
  'No internet connection. Check your network and try again.';

export const TIMEOUT_COPY =
  'This is taking longer than usual. Check your connection and retry.';

export const RATE_LIMIT_COPY =
  'Too many requests. Please wait a moment and try again.';

const HUMAN_MESSAGE_APIS = new Set<string>(['auth/otp/request']);

export interface ErrorCopyOptions {
  codeCopy?: Readonly<Record<string, string>>;
  api?: string;
  fallback?: string;
}

export function getErrorCode(error: unknown): string | null {
  return error instanceof ApiError && error.errorCode ? error.errorCode : null;
}

export function isInfraError(error: unknown): boolean {
  return error instanceof NetworkError || error instanceof TimeoutError;
}

/** HTTP status of an API failure, or null for transport/unknown errors. */
export function getErrorStatus(error: unknown): number | null {
  return error instanceof ApiError && typeof error.status === 'number'
    ? error.status
    : null;
}

/**
 * True when the backend's own message contains `needle`.
 *
 * Only for branching on a documented core-server error (e.g. the 409
 * "Mandate already approved"). The message itself is never shown — copy is
 * still resolved through {@link errorCopy}.
 */
export function errorMessageIncludes(error: unknown, needle: string): boolean {
  if (!(error instanceof Error) || !error.message) return false;
  return error.message.toLowerCase().includes(needle.toLowerCase());
}

export function errorCopy(
  error: unknown,
  options: ErrorCopyOptions = {},
): string {
  const { codeCopy, api, fallback } = options;

  const code = getErrorCode(error);
  if (code && codeCopy && code in codeCopy) return codeCopy[code];

  if (error instanceof NetworkError) return OFFLINE_COPY;
  if (error instanceof TimeoutError) return TIMEOUT_COPY;
  if (error instanceof RateLimitError) return RATE_LIMIT_COPY;

  if (
    error instanceof ApiError &&
    error.message &&
    api &&
    HUMAN_MESSAGE_APIS.has(api) &&
    typeof error.status === 'number' &&
    error.status >= 400 &&
    error.status < 500
  ) {
    return error.message;
  }

  return fallback ?? GENERIC_ERROR_COPY;
}

export function getRetryAfterSeconds(error: unknown): number | null {
  return error instanceof RateLimitError ? error.retryAfter : null;
}
