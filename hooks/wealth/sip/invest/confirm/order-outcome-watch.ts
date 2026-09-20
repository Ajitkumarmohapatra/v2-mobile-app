import { WEALTH_STATUS_POLL_MS } from '@/api/poll-intervals';
import { readInvestmentOrder } from '@/api/queries/wealth/useWealthQueries';
import { isSipOrderDecided } from '@/api/services/wealth/sip-status-policy';
import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { getErrorStatus } from '@/lib/errors';
import { logApiError, logDebug } from '@/lib/observability';
import { sleep } from '@/lib/utils';
import type { QueryClient } from '@tanstack/react-query';

const FLOW = 'wealth_sip_consent';
const API = 'wealth/investment-order/:id';
const SCREEN = 'sip_success';
const POLL_GAP_MS = WEALTH_STATUS_POLL_MS;
const MAX_POLL_ATTEMPTS = 15;
const MAX_WATCH_MS = 120_000;
const READ_TIMEOUT_MS = 15_000;

export type OrderWatchVerdict = 'decided' | 'timed_out' | 'unreadable';
type WatchOutcome = OrderWatchVerdict | 'aborted';

interface OrderWatch {
  promise: Promise<WatchOutcome>;
  controller: AbortController;
  subscribers: number;
}

class ReadDeadlineError extends Error {
  constructor() {
    super(`order read exceeded ${READ_TIMEOUT_MS}ms`);
    this.name = 'ReadDeadlineError';
  }
}

function isPermanentReadFailure(error: unknown): boolean {
  const status = getErrorStatus(error);
  return status === 404 || status === 403;
}

function readWithDeadline(
  queryClient: QueryClient,
  investmentOrderId: string,
  watchSignal: AbortSignal,
): Promise<InvestmentOrderDetailsResponse> {
  const read = new AbortController();
  const abortRead = () => read.abort();
  watchSignal.addEventListener('abort', abortRead, { once: true });

  let deadline: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    deadline = setTimeout(() => {
      read.abort();
      reject(new ReadDeadlineError());
    }, READ_TIMEOUT_MS);
  });

  return Promise.race([
    readInvestmentOrder(queryClient, investmentOrderId, read.signal),
    timeout,
  ]).finally(() => {
    clearTimeout(deadline);
    watchSignal.removeEventListener('abort', abortRead);
  });
}

function logReadFailure(
  error: unknown,
  investmentOrderId: string,
  attempt: number,
): void {
  logApiError(error, {
    api: API,
    flow: FLOW,
    screen: SCREEN,
    action:
      error instanceof ReadDeadlineError
        ? 'poll_read_timeout'
        : 'poll_order_outcome',
    safePayload: { investment_order_id: investmentOrderId, attempt },
  });
}

async function runWatch(
  queryClient: QueryClient,
  investmentOrderId: string,
  signal: AbortSignal,
): Promise<WatchOutcome> {
  const startedAt = Date.now();
  for (let attempt = 1; ; attempt += 1) {
    try {
      const order = await readWithDeadline(
        queryClient,
        investmentOrderId,
        signal,
      );
      if (isSipOrderDecided(order.status)) return 'decided';
    } catch (error) {
      if (signal.aborted) return 'aborted';
      logReadFailure(error, investmentOrderId, attempt);
      if (isPermanentReadFailure(error)) return 'unreadable';
    }
    if (signal.aborted) return 'aborted';
    if (
      attempt >= MAX_POLL_ATTEMPTS ||
      Date.now() - startedAt >= MAX_WATCH_MS
    ) {
      logDebug(
        '[sip-outcome] still settling after poll window',
        investmentOrderId,
      );
      return 'timed_out';
    }
    await sleep(POLL_GAP_MS);
    if (signal.aborted) return 'aborted';
  }
}

const watches = new Map<string, OrderWatch>();

function forgetWatch(investmentOrderId: string, watch: OrderWatch): void {
  if (watches.get(investmentOrderId) === watch) {
    watches.delete(investmentOrderId);
  }
}

function startWatch(
  queryClient: QueryClient,
  investmentOrderId: string,
): OrderWatch {
  const controller = new AbortController();
  const watch: OrderWatch = {
    controller,
    subscribers: 0,
    promise: runWatch(queryClient, investmentOrderId, controller.signal)
      .catch((error: unknown) => {
        logApiError(error, {
          api: API,
          flow: FLOW,
          screen: SCREEN,
          action: 'poll_order_outcome',
          safePayload: {
            investment_order_id: investmentOrderId,
            crashed: true,
          },
        });
        return 'unreadable' as const;
      })
      .finally(() => forgetWatch(investmentOrderId, watch)),
  };
  watches.set(investmentOrderId, watch);
  return watch;
}

export function watchInvestmentOrder(
  queryClient: QueryClient,
  investmentOrderId: string,
  onVerdict: (verdict: OrderWatchVerdict) => void,
): () => void {
  const watch =
    watches.get(investmentOrderId) ??
    startWatch(queryClient, investmentOrderId);
  watch.subscribers += 1;

  let active = true;
  void watch.promise.then((outcome) => {
    if (active && outcome !== 'aborted') onVerdict(outcome);
  });

  return () => {
    if (!active) return;
    active = false;
    watch.subscribers -= 1;
    if (watch.subscribers > 0) return;
    watch.controller.abort();
    forgetWatch(investmentOrderId, watch);
  };
}
