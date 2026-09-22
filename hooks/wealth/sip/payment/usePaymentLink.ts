import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { ApiError } from '@/api/errors';
import { usePaymentUrlMutation } from '@/api/queries/wealth/useWealthQueries';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { useLatestRef } from '@/lib/utils';
import {
  normalizeMandateLink as normalizePaymentLink,
  type MandateLink as PaymentLink,
} from '@/lib/wealth/mandate-url';
import {
  classifyPaymentInitiationFailure,
  isRetryablePaymentProblem,
  type PaymentLinkProblem,
} from '@/lib/wealth/payment-initiation';
import {
  claimPaymentRequestSlot,
  isPaymentLinkFresh,
  PAYMENT_LINK_UNCHANGED_RETRY_MS,
  paymentLinkRemainingMs,
  releasePaymentRequestSlot,
} from '@/lib/wealth/payment-link';
import { PAYMENT_LINK_COPY } from '@/lib/wealth/payment-screen-model';
import {
  readConsentPaymentSession,
  rememberPaymentLinkSeen,
} from '@/store/wealth';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_sip_payment';
const SCREEN = 'sip_payment';
export const PAYMENT_LINK_API = 'wealth/investment-order/:id/payment-url';

export type PaymentLinkTrigger =
  | 'entry'
  | 'first'
  | 'retry'
  | 'stale_link'
  | 'after_failure'
  | 'collect_pending';

function failureBody(cause: unknown): unknown {
  if (!(cause instanceof ApiError)) return cause;
  return cause.data ?? cause.message;
}

function describe(problem: PaymentLinkProblem, cause: unknown): string {
  switch (problem) {
    case 'offline':
    case 'server':
    case 'rate_limited':
      return errorCopy(cause, {
        api: PAYMENT_LINK_API,
        fallback: PAYMENT_LINK_COPY[problem],
      });
    default:
      return PAYMENT_LINK_COPY[problem];
  }
}

export function usePaymentLink(investmentOrderId: string) {
  const { isPending, mutateAsync } = usePaymentUrlMutation();

  const [heldLink, setHeldLink] = useState<PaymentLink | null>(null);
  const [issuedAt, setIssuedAt] = useState<number | null>(null);
  const [unchanged, setUnchanged] = useState(false);
  const [problem, setProblem] = useState<PaymentLinkProblem | null>(null);
  const [message, setMessage] = useState<string>();
  const [failedOrderStatus, setFailedOrderStatus] = useState<string | null>(
    null,
  );

  const [now, setNow] = useState(() => Date.now());

  const lastIssue = useRef<{ url: string; issuedAt: number } | null>(null);

  const inFlight = useRef(false);
  const attempt = useRef(0);
  const reported = useRef<PaymentLinkProblem | null>(null);
  const held = useLatestRef(heldLink);
  const [scopedOrderId, setScopedOrderId] = useState(investmentOrderId);

  if (scopedOrderId !== investmentOrderId) {
    setScopedOrderId(investmentOrderId);
    setHeldLink(null);
    setIssuedAt(null);
    setUnchanged(false);
    setProblem(null);
    setMessage(undefined);
    setFailedOrderStatus(null);
  }

  useEffect(() => {
    attempt.current = 0;
    reported.current = null;

    const persisted = readConsentPaymentSession(investmentOrderId);
    lastIssue.current =
      persisted?.linkUrl && persisted.linkFirstSeenAt != null
        ? { url: persisted.linkUrl, issuedAt: persisted.linkFirstSeenAt }
        : null;
  }, [investmentOrderId]);

  useEffect(() => {
    if (issuedAt === null) return;
    const remaining = paymentLinkRemainingMs(issuedAt, now);
    if (remaining <= 0) return;
    const step = Math.min(remaining, remaining % 60_000 || 60_000);
    const timer = setTimeout(() => setNow(Date.now()), step);
    return () => clearTimeout(timer);
  }, [issuedAt, now]);

  useEffect(() => {
    if (!unchanged) return;
    const timer = setTimeout(
      () => setUnchanged(false),
      PAYMENT_LINK_UNCHANGED_RETRY_MS,
    );
    return () => clearTimeout(timer);
  }, [unchanged]);

  const fail = useCallback(
    (next: PaymentLinkProblem, cause: unknown, httpStatus: number | null) => {
      setProblem(next);
      setMessage(describe(next, cause));
      if (reported.current !== next) {
        reported.current = next;
        logApiError(cause, {
          api: PAYMENT_LINK_API,
          flow: FLOW,
          screen: SCREEN,
          action: 'request_link',
          detail: `problem=${next} http_status=${httpStatus ?? 'none'} order=${investmentOrderId}`,
          safePayload: { attempt: attempt.current },
        });
      }
      haptics.error();
    },
    [investmentOrderId],
  );

  const request = useCallback(
    async (trigger: PaymentLinkTrigger) => {
      if (!investmentOrderId) return;

      if (held.current || inFlight.current || isPending) return;
      if (!claimPaymentRequestSlot(investmentOrderId)) return;

      inFlight.current = true;
      attempt.current += 1;
      const attemptNumber = attempt.current;
      setProblem(null);
      setMessage(undefined);
      setUnchanged(false);
      setFailedOrderStatus(null);

      logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_LINK_REQUESTED, {
        trigger,
        attempt: attemptNumber,
      });

      try {
        const response = await mutateAsync({ investmentOrderId });
        const raw = response.checkoutUrl;
        const link = normalizePaymentLink(raw);

        const previous = lastIssue.current;
        const sameUrl = Boolean(raw) && raw === previous?.url;
        const expired =
          previous != null && !isPaymentLinkFresh(previous.issuedAt);
        const wasUnchanged = sameUrl && expired;

        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_LINK_RECEIVED, {
          trigger,
          attempt: attemptNumber,
          has_url: Boolean(link),
          unchanged: wasUnchanged,
        });

        if (!raw || !link) {
          fail('unopenable', 'payment_link_unopenable', 200);
          return;
        }

        const issued = rememberPaymentLinkSeen(investmentOrderId, raw);
        lastIssue.current = { url: raw, issuedAt: issued };
        reported.current = null;
        setUnchanged(wasUnchanged);
        setIssuedAt(issued);
        setNow(Date.now());
        setHeldLink(link);
      } catch (cause) {
        const httpStatus = getErrorStatus(cause);
        const failure = classifyPaymentInitiationFailure(
          httpStatus,
          failureBody(cause),
        );
        releasePaymentRequestSlot(investmentOrderId);
        setFailedOrderStatus(failure.orderStatus);

        logEvent(ANALYTICS_EVENT_NAMES.WEALTH_SIP_PAYMENT_LINK_FAILED, {
          trigger,
          attempt: attemptNumber,
          problem: failure.problem,
          http_status: httpStatus,
        });

        fail(failure.problem, cause, httpStatus);
      } finally {
        inFlight.current = false;
      }
    },
    [fail, held, investmentOrderId, isPending, mutateAsync],
  );

  const discard = useCallback(() => {
    setHeldLink(null);
    setIssuedAt(null);
    setUnchanged(false);
    setProblem(null);
    setMessage(undefined);
    setFailedOrderStatus(null);
  }, []);

  const remainingMs = paymentLinkRemainingMs(issuedAt, now);

  return {
    link: heldLink,
    requesting: isPending,
    problem,
    retryable: problem != null && isRetryablePaymentProblem(problem),
    message,
    unchanged,
    issuedAt,
    fresh: remainingMs > 0,
    remainingMs,
    failedOrderStatus,
    request,
    discard,
  };
}
