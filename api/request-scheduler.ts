import { RateLimitError } from '@/api/errors';
import { logDebug } from '@/lib/observability';

/**
 * Outbound request scheduler: caps how many calls are in flight and absorbs the
 * edge rate limiter's 429s instead of handing them to the user.
 *
 * A cold start opens with a burst — the onboarding gate's four reads land in the
 * same tick as the dashboard's six — which is enough for the limiter to reject
 * one of them. A 429 is deliberately not retried by React Query (retrying into a
 * closed bucket is what gets an app banned), so one rejected read became a
 * full-screen "Too many requests" on every launch, even though the very same
 * call succeeds a moment later.
 *
 * Two rules fix that at the transport, where every caller gets them:
 *   1. At most `MAX_CONCURRENT_REQUESTS` sockets open, so the burst is spread
 *      out rather than fired as one salvo.
 *   2. A 429 closes the gate for everyone for the backoff window and the
 *      rejected call is re-sent afterwards. Requests queued behind it wait out
 *      the same window instead of each earning their own 429.
 */

const MAX_CONCURRENT_REQUESTS = 4;
const MAX_RATE_LIMIT_RETRIES = 2;
/** Longest a request may be held waiting out a limit before it simply fails. */
const MAX_BACKOFF_MS = 4_000;
/** First backoff when the server did not say how long to wait. */
const BASE_BACKOFF_MS = 600;
/** Spread simultaneous retries so they do not re-burst in lockstep. */
const MAX_JITTER_MS = 250;

let inFlight = 0;
const queued: (() => void)[] = [];
/** Epoch ms before which nothing may be sent. Shared by every request. */
let gateOpensAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function jitter(): number {
  return Math.floor(Math.random() * MAX_JITTER_MS);
}

function acquireSlot(): Promise<void> {
  if (inFlight < MAX_CONCURRENT_REQUESTS) {
    inFlight += 1;
    return Promise.resolve();
  }
  return new Promise<void>((resolve) => {
    queued.push(() => {
      inFlight += 1;
      resolve();
    });
  });
}

function releaseSlot(): void {
  inFlight -= 1;
  queued.shift()?.();
}

/**
 * How long to wait before re-sending, or null when this one should not be
 * retried at all.
 *
 * A server-supplied `Retry-After` is an instruction rather than a hint: it is
 * honoured when it is short enough to wait out, and gives up when it is not —
 * the OTP endpoints answer with a minute-long cooldown, and holding the user on
 * a spinner for that is worse than the error they can act on.
 */
function backoffMs(error: RateLimitError, attempt: number): number | null {
  if (error.retryAfterFromServer) {
    const ms = error.retryAfter * 1_000;
    return ms > 0 && ms <= MAX_BACKOFF_MS ? ms : null;
  }
  return Math.min(BASE_BACKOFF_MS * 2 ** attempt, MAX_BACKOFF_MS);
}

/**
 * Run `send` under the concurrency cap and the shared rate-limit gate.
 *
 * Retrying a 429 is safe for every method, POST included: the limiter rejects
 * the request before the backend sees it, so nothing was applied.
 */
export async function scheduleRequest<T>(send: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    const cooldown = gateOpensAt - Date.now();
    if (cooldown > 0) await sleep(cooldown + jitter());

    await acquireSlot();
    try {
      return await send();
    } catch (error) {
      if (!(error instanceof RateLimitError)) throw error;
      if (attempt >= MAX_RATE_LIMIT_RETRIES) throw error;

      const delay = backoffMs(error, attempt);
      if (delay == null) throw error;

      gateOpensAt = Math.max(gateOpensAt, Date.now() + delay);
      logDebug(
        `[api] 429 — pausing requests ${delay}ms (attempt ${attempt + 1}/${MAX_RATE_LIMIT_RETRIES})`,
      );
    } finally {
      releaseSlot();
    }
  }
}

/** Test seam: drop the queue state between scenarios. */
export function resetRequestScheduler(): void {
  inFlight = 0;
  queued.length = 0;
  gateOpensAt = 0;
}
