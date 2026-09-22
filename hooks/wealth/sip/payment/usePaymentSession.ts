import {
  WEALTH_PAYMENT_REDIRECT_POLL_MS,
  WEALTH_STATUS_POLL_MS,
} from '@/api/poll-intervals';
import {
  useInvestmentOrderQuery,
  usePaymentStatusQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { WealthPaymentStatus } from '@/api/types/wealth';
import { errorMessageIncludes, getErrorStatus } from '@/lib/errors';
import { PAYMENT_COLLECT_WINDOW_MS } from '@/lib/wealth/payment-link';
import {
  isTerminalPaymentPhase,
  resolvePaymentPhase,
  shouldPollPaymentState,
  type PaymentAttemptRead,
  type PaymentOrderRead,
  type PaymentPhase,
} from '@/lib/wealth/payment-status';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const ORDER_MISSING_MESSAGE = 'Investment order not found';
const LOADING_BUDGET_MS = 12_000;
const PLACING_BUDGET_MS = 90_000;
const WAIT_BUDGET_MS = 90_000;
const LOADING_TICK_MS = 1_000;
const WAIT_TICK_MS = 5_000;
const RECONCILE_BUDGET_MS = 8_000;

const REFRESH_FAILED_LINE =
  "We couldn't refresh this payment just now. We'll keep trying.";
const AUTO_CHECK_STOPPED_LINE =
  "We've stopped checking automatically. Check again whenever you're ready — your payment is safe either way.";
const CHECKED_NO_CHANGE_LINE =
  'Checked just now — no change yet. Banks can take a few minutes to confirm a payment.';
const CHECK_FAILED_LINE =
  "We couldn't check this payment just now. Your payment is safe either way — try again in a moment.";

const WAIT_NOTICE_PHASES: ReadonlySet<PaymentPhase> = new Set([
  'placing',
  'stuck',
  'in_progress',
  'in_progress_slow',
  'settling',
  'settling_slow',
  'collect_pending',
  'closed_payment_live',
]);

interface PaymentSessionInput {
  investmentOrderId: string;
  routeResolving: boolean;
  missingOrderId: boolean;
  hasHeldLink: boolean;
  linkFresh: boolean;
  handoffPending: boolean;
  handoffAt: number | null;
  screenFocused: boolean;
  overlayOpen: boolean;
  placementRefused?: boolean;
}

/**
 * Whether a budget has run out. Counted from the moment it is armed, or from
 * `startedAt` when the clock began elsewhere (a handoff that may already be
 * old by the time this screen mounts). Disarming clears the verdict in the
 * same frame; re-arming starts over.
 */
function useDeadline(
  armed: boolean,
  budgetMs: number,
  tickMs: number,
  startedAt: number | null = null,
): { spent: boolean; reset: () => void } {
  // Disarming clears the verdict, and a new `startedAt` is a new clock: an
  // expired handoff must not make the next one read as already over.
  const [verdict, setVerdict] = useState({ armed, startedAt, spent: false });
  if (verdict.armed !== armed || verdict.startedAt !== startedAt) {
    setVerdict({ armed, startedAt, spent: false });
  }
  const spent =
    verdict.armed === armed && verdict.startedAt === startedAt && verdict.spent;

  /** When this budget's clock began, for a budget that started on arming. */
  const clockStartedAt = useRef<number | null>(null);

  useEffect(() => {
    if (!armed) {
      clockStartedAt.current = null;
      return;
    }
    if (spent) return;

    clockStartedAt.current = startedAt ?? clockStartedAt.current ?? Date.now();
    const deadlineAt = clockStartedAt.current + budgetMs;
    let timer: ReturnType<typeof setTimeout>;
    const checkDeadline = () => {
      const remainingMs = deadlineAt - Date.now();
      if (remainingMs <= 0) {
        setVerdict({ armed, startedAt, spent: true });
        return;
      }
      timer = setTimeout(checkDeadline, Math.min(tickMs, remainingMs));
    };
    timer = setTimeout(checkDeadline, Math.max(0, deadlineAt - Date.now()));
    return () => clearTimeout(timer);
  }, [armed, budgetMs, spent, startedAt, tickMs]);

  const reset = useCallback(() => {
    clockStartedAt.current = null;
    setVerdict({ armed, startedAt, spent: false });
  }, [armed, startedAt]);

  return { spent, reset };
}

function waitForRead(work: Promise<unknown>): Promise<void> {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, RECONCILE_BUDGET_MS);
    void work
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
}

function resolveReadState(input: {
  orderSettled: boolean;
  orderErrorStatus: number | null;
  orderFailed: boolean;
  paymentAvailable: boolean;
  paymentErrorStatus: number | null;
  paymentFailed: boolean;
  paymentSaysOrderMissing: boolean;
}): { orderRead: PaymentOrderRead; paymentRead: PaymentAttemptRead } {
  let orderRead: PaymentOrderRead = 'ok';
  if (
    input.orderErrorStatus === 404 ||
    (!input.orderSettled && input.paymentSaysOrderMissing)
  ) {
    orderRead = 'not_found';
  } else if (input.orderFailed && !input.orderSettled) {
    orderRead = 'unreadable';
  }

  let paymentRead: PaymentAttemptRead = 'none';
  if (input.paymentAvailable) paymentRead = 'ok';
  else if (input.paymentErrorStatus === 404 && !input.paymentSaysOrderMissing) {
    paymentRead = 'no_attempt';
  } else if (input.paymentFailed && !input.paymentSaysOrderMissing) {
    paymentRead = 'unreadable';
  }

  return { orderRead, paymentRead };
}

function pollingIntervals(input: {
  hasOrder: boolean;
  screenFocused: boolean;
  overlayOpen: boolean;
  autoStopped: boolean;
  phase: PaymentPhase;
  paymentStatus: WealthPaymentStatus | null;
}): { order: number | false; payment: number | false } {
  const polling = shouldPollPaymentState({
    hasInvestmentOrder: input.hasOrder,
    screenFocused: input.screenFocused,
    phase: input.phase,
    paymentStatus: input.paymentStatus,
    budgetSpent: input.autoStopped,
  });

  if (!input.overlayOpen) {
    const interval = polling ? WEALTH_STATUS_POLL_MS : false;
    return { order: interval, payment: interval };
  }

  const payment =
    input.hasOrder &&
    input.screenFocused &&
    !input.autoStopped &&
    !isTerminalPaymentPhase(input.phase)
      ? WEALTH_PAYMENT_REDIRECT_POLL_MS
      : false;
  return { order: false, payment };
}

export function usePaymentSession(input: PaymentSessionInput) {
  const {
    investmentOrderId,
    routeResolving,
    missingOrderId,
    hasHeldLink,
    linkFresh,
    handoffPending,
    handoffAt,
    screenFocused,
    overlayOpen,
    placementRefused = false,
  } = input;

  const hasOrder = Boolean(investmentOrderId);
  const [readsEnabled, setReadsEnabledState] = useState(true);
  const readsEnabledRef = useRef(true);
  const [orderInterval, setOrderInterval] = useState<number | false>(false);
  const [paymentInterval, setPaymentInterval] = useState<number | false>(false);
  const [checking, setChecking] = useState(false);
  const deliberateRead = useRef(false);
  const [lastCheck, setLastCheck] = useState<{
    manual: boolean;
    failed: boolean;
  } | null>(null);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: hasOrder,
    refetchInterval: orderInterval,
  });
  const paymentQuery = usePaymentStatusQuery(investmentOrderId, {
    enabled: hasOrder && readsEnabled,
    refetchInterval: paymentInterval,
  });

  const orderStatus = (orderQuery.data?.status ?? '').trim().toLowerCase();
  const orderSettled = orderQuery.data !== undefined;
  const orderErrorStatus = getErrorStatus(orderQuery.error);
  const paymentErrorStatus = getErrorStatus(paymentQuery.error);
  const paymentSaysOrderMissing =
    paymentErrorStatus === 404 &&
    errorMessageIncludes(paymentQuery.error, ORDER_MISSING_MESSAGE);
  const { orderRead, paymentRead: observedPaymentRead } = resolveReadState({
    orderSettled,
    orderErrorStatus,
    orderFailed: orderQuery.isError,
    paymentAvailable: paymentQuery.data !== undefined,
    paymentErrorStatus,
    paymentFailed: paymentQuery.isError,
    paymentSaysOrderMissing,
  });

  // The last settled read stands while a refetch reports nothing at all.
  const [settledPaymentRead, setSettledPaymentRead] = useState<{
    investmentOrderId: string;
    value: PaymentAttemptRead;
  } | null>(null);
  if (
    observedPaymentRead !== 'none' &&
    (settledPaymentRead?.investmentOrderId !== investmentOrderId ||
      settledPaymentRead.value !== observedPaymentRead)
  ) {
    setSettledPaymentRead({ investmentOrderId, value: observedPaymentRead });
  }
  let paymentRead = observedPaymentRead;
  if (
    paymentRead === 'none' &&
    settledPaymentRead?.investmentOrderId === investmentOrderId
  ) {
    paymentRead = settledPaymentRead.value;
  }

  const paymentStatus = paymentQuery.data?.status ?? null;
  const consentGrace = orderQuery.isFetching;
  const { spent: loadingBudgetSpent } = useDeadline(
    hasOrder && !missingOrderId && !orderSettled,
    LOADING_BUDGET_MS,
    LOADING_TICK_MS,
  );
  const { spent: placingBudgetSpent, reset: resetPlacingBudget } = useDeadline(
    orderStatus === 'consent_verified' ||
      (orderStatus === 'consent_pending' && consentGrace),
    PLACING_BUDGET_MS,
    WAIT_TICK_MS,
  );
  const { spent: waitBudgetSpent, reset: resetWaitBudget } = useDeadline(
    paymentStatus === WealthPaymentStatus.SUCCESS ||
      paymentStatus === WealthPaymentStatus.INITIATED ||
      paymentStatus === WealthPaymentStatus.APPROVED ||
      (paymentStatus === WealthPaymentStatus.PENDING && handoffPending),
    WAIT_BUDGET_MS,
    WAIT_TICK_MS,
  );

  // The collect window is measured from the handoff itself, which may predate
  // this mount.
  const { spent: collectWindowSpent } = useDeadline(
    handoffPending && handoffAt !== null,
    PAYMENT_COLLECT_WINDOW_MS,
    WAIT_TICK_MS,
    handoffAt,
  );

  // The phase this order last resolved to, fed back for the reads that can
  // only say "unknown". `resolvePaymentPhase` is a fixed point of its own
  // output, so recording it during render settles in one extra pass.
  const [lastPhase, setLastPhase] = useState<{
    investmentOrderId: string;
    value: PaymentPhase;
  } | null>(null);
  const carriedPhase =
    lastPhase?.investmentOrderId === investmentOrderId ? lastPhase.value : null;
  const phase = resolvePaymentPhase({
    routeResolving,
    missingOrderId,
    orderSettled,
    orderRead,
    orderStatus,
    isSip: orderQuery.data?.systematic ?? null,
    bankId: orderQuery.data?.bankId ?? null,
    paymentRead,
    paymentStatus,
    hasHeldLink,
    linkFresh,
    handoffPending,
    collectWindowOpen: handoffAt !== null && !collectWindowSpent,
    consentGrace,
    placingBudgetSpent,
    waitBudgetSpent,
    loadingBudgetSpent,
    placementRefused,
    lastPhase: carriedPhase,
  });
  if (
    lastPhase?.investmentOrderId !== investmentOrderId ||
    lastPhase.value !== phase
  ) {
    setLastPhase({ investmentOrderId, value: phase });
  }

  const autoStopped = placingBudgetSpent || waitBudgetSpent;
  const intervals = pollingIntervals({
    hasOrder,
    screenFocused,
    overlayOpen,
    autoStopped,
    phase,
    paymentStatus,
  });
  // The queries above read the intervals from state, so the frame that decides
  // a new cadence also applies it.
  if (orderInterval !== intervals.order) setOrderInterval(intervals.order);
  if (paymentInterval !== intervals.payment) {
    setPaymentInterval(intervals.payment);
  }

  const { refetch: refetchOrder } = orderQuery;
  const { refetch: refetchPayment } = paymentQuery;
  const runReads = useCallback(async (): Promise<boolean> => {
    if (!investmentOrderId) return false;
    const reads: Promise<{ isError: boolean; error: unknown }>[] = [
      refetchOrder(),
    ];
    if (readsEnabledRef.current) reads.push(refetchPayment());
    const results = await Promise.all(reads);
    return results.every(
      (result) => !result.isError || getErrorStatus(result.error) === 404,
    );
  }, [investmentOrderId, refetchOrder, refetchPayment]);

  useFocusEffect(
    useCallback(() => {
      void runReads();
    }, [runReads]),
  );

  const [pollingWasAutoStopped, setPollingWasAutoStopped] =
    useState(autoStopped);
  if (pollingWasAutoStopped !== autoStopped) {
    setPollingWasAutoStopped(autoStopped);
    if (autoStopped) setLastCheck({ manual: false, failed: false });
  }

  const setReadsEnabled = useCallback((enabled: boolean) => {
    if (!enabled) setSettledPaymentRead(null);
    readsEnabledRef.current = enabled;
    setReadsEnabledState(enabled);
  }, []);

  const checkAgain = useCallback(async () => {
    if (deliberateRead.current) return;
    deliberateRead.current = true;
    setChecking(true);
    let landed = false;
    try {
      landed = await runReads();
    } finally {
      deliberateRead.current = false;
      setChecking(false);
      setLastCheck({ manual: true, failed: !landed });
      resetPlacingBudget();
      resetWaitBudget();
    }
  }, [resetPlacingBudget, resetWaitBudget, runReads]);

  const reconcile = useCallback(async () => {
    if (!investmentOrderId || deliberateRead.current) return;
    deliberateRead.current = true;
    setChecking(true);
    try {
      await waitForRead(runReads());
    } finally {
      deliberateRead.current = false;
      setChecking(false);
    }
  }, [investmentOrderId, runReads]);

  const readFailing =
    (orderQuery.isError && orderErrorStatus !== 404) ||
    paymentRead === 'unreadable';
  const errorLine =
    readFailing && phase !== 'unreadable' ? REFRESH_FAILED_LINE : undefined;

  let noticeLine: string | undefined;
  if (lastCheck && WAIT_NOTICE_PHASES.has(phase)) {
    if (!lastCheck.manual) noticeLine = AUTO_CHECK_STOPPED_LINE;
    else
      noticeLine = lastCheck.failed
        ? CHECK_FAILED_LINE
        : CHECKED_NO_CHANGE_LINE;
  }

  return {
    phase,
    orderStatus,
    paymentStatus,
    amount: orderQuery.data?.amount ?? null,
    systematic: orderQuery.data?.systematic ?? null,
    frequency: orderQuery.data?.frequency ?? null,
    checking,
    errorLine,
    noticeLine,
    checkAgain,
    setReadsEnabled,
    reconcile,
  };
}
