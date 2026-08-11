import { RateLimitError } from '@/api/errors';

export interface QueryRecoverySnapshot {
  actionDisabled: boolean;
  actionLabel: string;
  remainingSeconds: number;
  retryAt: number | null;
}

/**
 * Resolve one immutable cooldown deadline from a rate-limit failure.
 *
 * New transport errors carry the server's absolute deadline. The fallback is
 * retained for older/provider errors, but it is anchored to the first time the
 * UI observes that error so a re-render cannot move the deadline forward.
 */
export function resolveRateLimitDeadline(
  error: unknown,
  observedAt: number,
): number | null {
  if (!(error instanceof RateLimitError)) return null;

  if (
    typeof error.retryAt === 'number' &&
    Number.isFinite(error.retryAt) &&
    error.retryAt > 0
  ) {
    return error.retryAt;
  }

  if (!Number.isFinite(error.retryAfter) || error.retryAfter <= 0) return null;
  return observedAt + Math.ceil(error.retryAfter * 1_000);
}

/** Pure view model used by the shared recovery card and focused tests. */
export function queryRecoverySnapshot(
  error: unknown,
  now: number,
  retrying: boolean,
  frozenRetryAt?: number | null,
): QueryRecoverySnapshot {
  const retryAt =
    frozenRetryAt === undefined
      ? resolveRateLimitDeadline(error, now)
      : frozenRetryAt;
  const remainingSeconds = retryAt
    ? Math.max(0, Math.ceil((retryAt - now) / 1_000))
    : 0;

  return {
    actionDisabled: retrying || remainingSeconds > 0,
    actionLabel:
      remainingSeconds > 0 ? `Retry in ${remainingSeconds}s` : 'Retry',
    remainingSeconds,
    retryAt,
  };
}
