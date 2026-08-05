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
 *   3. A limit we cannot wait out (a minute-long `Retry-After`) is remembered
 *      against that one route, and calls to it fail locally until the window
 *      passes. The server counts a rejected request the same as a served one,
 *      so re-sending into a closed bucket buys nothing — it only costs battery
 *      and hides how long the caller actually has to wait.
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
/** Epoch ms before which a given route is known to be rate-limited. */
const routeOpensAt = new Map<string, number>();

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
 * The bucket a call lands in server-side: the route, not the resource.
 *
 * `/users/USER10000001` and `/users/USER10000002` are the same handler and so
 * share one limit, while `/users/:id` and `/users/:id/bank-accounts` do not.
 * Identifiers are folded away; short segments like `v1` are structure, not ids.
 */
export function routeKeyFor(method: string, endpoint: string): string {
  const path = endpoint.split('?')[0];
  const normalized = path
    .split('/')
    .map((segment) =>
      segment.length >= 6 && /\d/.test(segment) ? ':id' : segment,
    )
    .join('/');

  return `${method.toUpperCase()} ${normalized}`;
}

/** Milliseconds left on this route's known cooldown; 0 when it is open. */
function routeCooldownMs(routeKey: string | undefined): number {
  if (!routeKey) return 0;

  const opensAt = routeOpensAt.get(routeKey);
  if (opensAt === undefined) return 0;

  const remaining = opensAt - Date.now();
  if (remaining <= 0) {
    routeOpensAt.delete(routeKey);
    return 0;
  }
  return remaining;
}

function rateLimitedFor(ms: number): RateLimitError {
  return new RateLimitError(Math.ceil(ms / 1_000), true);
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
export async function scheduleRequest<T>(
  send: () => Promise<T>,
  routeKey?: string,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    // A route still inside a window we already saw stated cannot succeed. Fail
    // here with the time left, so callers can count it down instead of showing
    // a bare error the user answers by tapping again.
    const routeCooldown = routeCooldownMs(routeKey);
    if (routeCooldown > MAX_BACKOFF_MS) throw rateLimitedFor(routeCooldown);
    if (routeCooldown > 0) await sleep(routeCooldown + jitter());

    const cooldown = gateOpensAt - Date.now();
    if (cooldown > 0) await sleep(cooldown + jitter());

    await acquireSlot();
    try {
      return await send();
    } catch (error) {
      if (!(error instanceof RateLimitError)) throw error;

      if (routeKey && error.retryAfterFromServer && error.retryAfter > 0) {
        routeOpensAt.set(routeKey, Date.now() + error.retryAfter * 1_000);
      }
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
  routeOpensAt.clear();
}
