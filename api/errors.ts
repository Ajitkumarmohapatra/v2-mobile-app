/** Typed API error hierarchy used across the api layer. */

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
  constructor(public readonly retryAfter: number) {
    super('Too many requests. Please try again later.', 429);
    this.name = 'RateLimitError';
  }
}
