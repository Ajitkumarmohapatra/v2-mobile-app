export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly data?: unknown,
    public readonly errorCode?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export class AuthError extends ApiError {
  constructor() {
    super('Unauthorized', 401);
    this.name = 'AuthError';
  }
}

/** Local admission failed before any network request was sent. */
export class AdmissionQueueFullError extends ApiError {
  constructor() {
    super(
      'Too many requests are waiting. Please try again shortly.',
      undefined,
      undefined,
      'ADMISSION_QUEUE_FULL',
    );
    this.name = 'AdmissionQueueFullError';
  }
}

/** A grouped request supplied limits that cannot form a finite rolling budget. */
export class InvalidRequestRateLimitGroupError extends ApiError {
  constructor() {
    super(
      'Invalid request rate-limit group configuration.',
      undefined,
      undefined,
      'INVALID_REQUEST_RATE_LIMIT_GROUP',
    );
    this.name = 'InvalidRequestRateLimitGroupError';
  }
}

/** True for Axios cancellation without importing Axios into shared errors. */
export function isRequestCanceled(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const candidate = error as { code?: unknown; name?: unknown };
  return (
    candidate.code === 'ERR_CANCELED' || candidate.name === 'CanceledError'
  );
}

export type RateLimitSource =
  'retry-after-delta' | 'retry-after-date' | 'fallback';

export interface ParsedRetryAfter {
  /** Positive whole seconds remaining, kept for existing countdown callers. */
  retryAfter: number;
  /** Absolute epoch-millisecond deadline used by the admission scheduler. */
  retryAt: number;
  source: Exclude<RateLimitSource, 'fallback'>;
}

/**
 * Parse either Retry-After wire format into one absolute deadline.
 *
 * Zero, expired dates, and malformed values are deliberately treated as an
 * absent header. They must not create an already-expired circuit that lets a
 * burst straight back through.
 */
export function parseRetryAfter(
  value: unknown,
  now = Date.now(),
): ParsedRetryAfter | null {
  if (typeof value !== 'string' && typeof value !== 'number') return null;

  const raw = String(value).trim();
  if (!raw) return null;

  if (/^\d+$/.test(raw)) {
    const retryAfter = Number(raw);
    if (!Number.isSafeInteger(retryAfter) || retryAfter <= 0) return null;

    const retryAt = now + retryAfter * 1_000;
    if (!Number.isFinite(retryAt)) return null;
    return { retryAfter, retryAt, source: 'retry-after-delta' };
  }

  const retryAt = Date.parse(raw);
  if (!Number.isFinite(retryAt) || retryAt <= now) return null;

  return {
    retryAfter: Math.ceil((retryAt - now) / 1_000),
    retryAt,
    source: 'retry-after-date',
  };
}

export interface RateLimitErrorContext {
  retryAt?: number;
  routeKey?: string;
  source?: RateLimitSource;
}

export class RateLimitError extends ApiError {
  public readonly retryAt: number | undefined;
  public readonly routeKey: string | undefined;
  public readonly source: RateLimitSource;

  constructor(
    public readonly retryAfter: number,
    /**
     * Whether `retryAfter` came from the response's `Retry-After` header or is
     * our own fallback. The transport waits out a short server-stated cooldown
     * but only guesses a backoff when the server stated nothing.
     */
    public readonly retryAfterFromServer: boolean = false,
    context: RateLimitErrorContext = {},
  ) {
    super('Too many requests. Please try again later.', 429);
    this.name = 'RateLimitError';
    this.retryAt =
      context.retryAt ??
      (retryAfterFromServer && Number.isFinite(retryAfter) && retryAfter > 0
        ? Date.now() + retryAfter * 1_000
        : undefined);
    this.routeKey = context.routeKey;
    this.source =
      context.source ??
      (retryAfterFromServer ? 'retry-after-delta' : 'fallback');
  }
}

export class NetworkError extends ApiError {
  constructor(message = 'Network unavailable') {
    super(message, undefined, undefined, 'NETWORK_UNAVAILABLE');
    this.name = 'NetworkError';
  }
}

/** The request was sent but the client gave up waiting (axios `timeout`). */
export class TimeoutError extends ApiError {
  constructor(message = 'Request timed out') {
    super(message, undefined, undefined, 'REQUEST_TIMEOUT');
    this.name = 'TimeoutError';
  }
}
