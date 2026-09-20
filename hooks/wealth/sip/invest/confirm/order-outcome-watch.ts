import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import { readInvestmentOrder } from '@/api/queries/wealth/useWealthQueries';
import { getSipOrderOutcome } from '@/api/services/wealth/sip-status-policy';
import { WealthOrderStatus } from '@/api/types/wealth';
import { getErrorStatus } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { sleep } from '@/lib/utils';
import type { QueryClient } from '@tanstack/react-query';

const FLOW = 'wealth_sip_consent';
/** Pause between one read returning and the next one starting. */
const POLL_GAP_MS = WEALTH_STATUS_POLL_MS;
/**
 * Reads before the watcher hands the wait back to the user. Counted, not
 * timed: a read that waits on a slow backend does not spend the window.
 */
const MAX_POLL_ATTEMPTS = 15;
/**
 * Longest a watch runs before it hands the wait back to the user, whatever
 * the reads did. Fifteen reads that each hit their deadline would otherwise
 * hold the spinner for close to five minutes; a user who has waited this
 * long is better served by the re-check screen than by more spinning.
 */
const MAX_WATCH_MS = 120_000;
/**
 * Longest a single read may take before it is abandoned and reissued.
 *
 * The order read runs a ledger refresh and an FP call server-side, so a few
 * seconds is normal. Past this it is not a slow answer but a request that is
 * not going to answer, and waiting on it would hold the whole watch.
 */
const READ_TIMEOUT_MS = 15_000;

/** How a watch ended. `aborted` is the last subscriber leaving; it is never reported. */
export type OrderWatchVerdict = 'decided' | 'timed_out' | 'unreadable';
type WatchOutcome = OrderWatchVerdict | 'aborted';

interface OrderWatch {
  promise: Promise<WatchOutcome>;
  controller: AbortController;
  subscribers: number;
}

/**
 * A status this screen has nothing further to wait for.
 *
 * Live and terminal orders are the verdicts; `payment_pending` is a decision
 * too — a one-time order now needs the user to pay, and the screen hands off
 * to the payment step rather than watching the order.
 */
export function isOrderDecided(status: string | null | undefined): boolean {
  if (getSipOrderOutcome(status) !== 'settling') return true;
  return (
    (status ?? '').trim().toLowerCase() === WealthOrderStatus.PAYMENT_PENDING
  );
}

/** The per-read deadline passed before the request answered. */
class ReadDeadlineError extends Error {
  constructor() {
    super(`order read exceeded ${READ_TIMEOUT_MS}ms`);
    this.name = 'ReadDeadlineError';
  }
}

/** A read the order will keep failing: it is gone, or not ours to see. */
function isPermanentReadFailure(error: unknown): boolean {
  const status = getErrorStatus(error);
  return status === 404 || status === 403;
}

const watches = new Map<string, OrderWatch>();

async function runWatch(
  queryClient: QueryClient,
  investmentOrderId: string,
  signal: AbortSignal,
): Promise<WatchOutcome> {
  const startedAt = Date.now();
  for (let attempt = 1; ; attempt += 1) {
    // Each read gets its own signal: the deadline ends this read only, while
    // the watch's signal ends the whole run.
    const read = new AbortController();
    const onAbort = () => read.abort();
    signal.addEventListener('abort', onAbort, { once: true });
    let deadline: ReturnType<typeof setTimeout> | undefined;
    try {
      // Raced, not merely aborted: the deadline must end this read's turn even
      // when the transport ignores the abort and leaves its promise pending.
      // A late answer from the abandoned read still lands through the seam,
      // which orders it against whatever is cached by then.
      const pending = readInvestmentOrder(queryClient, investmentOrderId, {
        signal: read.signal,
      });
      // Once abandoned, its rejection is nobody's to handle; the read already
      // logged it.
      pending.catch(() => undefined);
      const order = await Promise.race([
        pending,
        new Promise<never>((_, reject) => {
          deadline = setTimeout(() => {
            read.abort();
            reject(new ReadDeadlineError());
          }, READ_TIMEOUT_MS);
        }),
      ]);
      if (isOrderDecided(order.status)) return 'decided';
    } catch (error) {
      if (signal.aborted) return 'aborted';
      logApiError(error, {
        api: 'wealth/investment-order/:id',
        flow: FLOW,
        screen: 'sip_success',
        // A read the deadline ended is the one signal that tells a stalled
        // request apart from a slow order.
        action:
          error instanceof ReadDeadlineError
            ? 'poll_read_timeout'
            : 'poll_order_outcome',
        safePayload: { investment_order_id: investmentOrderId, attempt },
      });
      if (isPermanentReadFailure(error)) return 'unreadable';
    } finally {
      if (deadline !== undefined) clearTimeout(deadline);
      signal.removeEventListener('abort', onAbort);
    }
    if (signal.aborted) return 'aborted';
    if (
      attempt >= MAX_POLL_ATTEMPTS ||
      Date.now() - startedAt >= MAX_WATCH_MS
    ) {
      if (__DEV__) {
        console.warn(
          '[sip-outcome] still settling after poll window',
          investmentOrderId,
        );
      }
      return 'timed_out';
    }
    await sleep(POLL_GAP_MS);
    if (signal.aborted) return 'aborted';
  }
}

/**
 * Watch an order until the backend commits to an outcome.
 *
 * Reads the order itself, one request at a time with a gap measured from the
 * response, and publishes each answer through the cache seam so every screen
 * observing the order re-renders. It deliberately does not go through the
 * query's own fetch: a refetch joins whatever fetch is already in flight for
 * the key, and when that fetch is stuck — queued behind a read that never
 * returns, paused by a connectivity flap — the join never resolves and the
 * screen waits forever with no read ever made. This watcher owns its
 * requests, so a read that hangs is abandoned at {@link READ_TIMEOUT_MS} and
 * the next one is issued.
 *
 * One watch runs per order however many components subscribe; the last
 * subscriber to leave aborts it.
 */
export function watchInvestmentOrder(
  queryClient: QueryClient,
  investmentOrderId: string,
  onVerdict: (verdict: OrderWatchVerdict) => void,
): () => void {
  let watch = watches.get(investmentOrderId);
  if (!watch) {
    const controller = new AbortController();
    const started: OrderWatch = {
      controller,
      subscribers: 0,
      promise: runWatch(queryClient, investmentOrderId, controller.signal)
        .catch((error: unknown) => {
          logApiError(error, {
            api: 'wealth/investment-order/:id',
            flow: FLOW,
            screen: 'sip_success',
            action: 'poll_order_outcome',
            safePayload: {
              investment_order_id: investmentOrderId,
              crashed: true,
            },
          });
          return 'unreadable' as const;
        })
        .finally(() => {
          if (watches.get(investmentOrderId) === started) {
            watches.delete(investmentOrderId);
          }
        }),
    };
    watches.set(investmentOrderId, started);
    watch = started;
  }

  const subscribed = watch;
  subscribed.subscribers += 1;
  let active = true;
  void subscribed.promise.then((outcome) => {
    if (active && outcome !== 'aborted') onVerdict(outcome);
  });

  return () => {
    if (!active) return;
    active = false;
    subscribed.subscribers -= 1;
    if (subscribed.subscribers <= 0) {
      subscribed.controller.abort();
      if (watches.get(investmentOrderId) === subscribed) {
        watches.delete(investmentOrderId);
      }
    }
  };
}
