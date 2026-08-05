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

export class RateLimitError extends ApiError {
  constructor(
    public readonly retryAfter: number,
    /**
     * Whether `retryAfter` came from the response's `Retry-After` header or is
     * our own fallback. The transport waits out a short server-stated cooldown
     * but only guesses a backoff when the server stated nothing.
     */
    public readonly retryAfterFromServer: boolean = false,
  ) {
    super('Too many requests. Please try again later.', 429);
    this.name = 'RateLimitError';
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
