import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useState } from 'react';

import {
  useAdditionalDetailsEvaluationQuery,
  useMandateStatusQuery,
  useMandateUrlMutation,
  useWealthKycEvaluationQuery,
} from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { ROUTES } from '@/lib/routes';
import {
  useInvestmentOrderFlowStore,
  useWealthMandateSessionStore,
} from '@/store/wealth';

const FLOW = 'wealth_mandate';
const APPROVED = 'APPROVED';
const FAILED = new Set(['REJECTED', 'CANCELLED']);

function normalizeStatus(value: string | null | undefined): string | null {
  return value ? value.toUpperCase() : null;
}

function isTerminal(status: string | null): boolean {
  return status === APPROVED || (status != null && FAILED.has(status));
}

export function useMandateFlow() {
  const investmentOrderId = useInvestmentOrderFlowStore(
    (s) => s.draft?.investmentOrderId,
  );
  const session = useWealthMandateSessionStore((s) => s.session);
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);
  const resetSession = useWealthMandateSessionStore(
    (s) => s.resetMandateSession,
  );
  const urlMutation = useMandateUrlMutation();
  const [error, setError] = useState<string>();

  // A mandate belongs to *this* order and has been created — persisted, so it
  // survives the hand-off to a bank app or an app restart mid-authorization.
  // Local component state can't: navigating away and back would drop it and
  // silently stop polling on an in-flight mandate.
  const sessionMatchesOrder =
    Boolean(investmentOrderId) &&
    session.investmentOrderId === investmentOrderId &&
    session.status != null;

  const status = normalizeStatus(session.status);
  const terminal = isTerminal(status);
  // Poll only while an in-flight mandate exists and hasn't settled — otherwise
  // the status endpoint 404s (no mandate) or is re-hit forever after it settles.
  const shouldPoll = sessionMatchesOrder && !terminal;

  const statusQuery = useMandateStatusQuery(investmentOrderId ?? '', {
    enabled: shouldPoll,
    refetchInterval: shouldPoll ? 2500 : false,
  });

  const approved = status === APPROVED;

  // Next-step resolution runs once the mandate is approved.
  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });
  const kycQuery = useWealthKycEvaluationQuery({ enabled: approved });

  // Fold each poll result into the persisted session (single source of truth).
  useEffect(() => {
    const polled = normalizeStatus(statusQuery.data?.status);
    if (polled) {
      setSession({
        investmentOrderId: investmentOrderId ?? null,
        status: polled,
        failureReason: statusQuery.data?.failureReason ?? null,
      });
    }
  }, [investmentOrderId, setSession, statusQuery.data]);

  useEffect(() => {
    if (!statusQuery.error) return;
    logApiError(statusQuery.error, {
      api: 'wealth/investment-order/:id/mandate/status',
      flow: FLOW,
      screen: 'mandate_feedback',
      action: 'poll_status',
      safePayload: { investment_order_id: investmentOrderId },
    });
  }, [investmentOrderId, statusQuery.error]);

  useEffect(() => {
    if (detailsQuery.error) {
      logApiError(detailsQuery.error, {
        api: 'wealth/additional-details/evaluation',
        flow: FLOW,
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
    }
    if (kycQuery.error) {
      logApiError(kycQuery.error, {
        api: 'wealth/kyc/evaluation',
        flow: FLOW,
        screen: 'mandate_feedback',
        action: 'resolve_next_step',
        safePayload: { investment_order_id: investmentOrderId },
      });
    }
  }, [detailsQuery.error, investmentOrderId, kycQuery.error]);

  const start = useCallback(async () => {
    if (!investmentOrderId) {
      setError(
        'Your investment setup is incomplete. Please restart SIP setup.',
      );
      return;
    }
    setError(undefined);
    // Fresh attempt: clear any stale (possibly terminal) session for this order.
    resetSession();
    try {
      const result = await urlMutation.mutateAsync(investmentOrderId);
      if (!result.url) throw new Error('Mandate authorization URL was missing');
      setSession({
        investmentOrderId,
        redirectUrl: result.url,
        status: 'CREATED',
        failureReason: null,
      });
      // Closing the bank page proves nothing — the poll above decides.
      await WebBrowser.openBrowserAsync(result.url);
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order/:id/mandate/url',
        flow: FLOW,
        screen: 'mandate_feedback',
        action: 'start_mandate',
        safePayload: { investment_order_id: investmentOrderId },
      });
      resetSession();
      setError("We couldn't start AutoPay. Please try again.");
    }
  }, [investmentOrderId, resetSession, setSession, urlMutation]);

  const resolvingNextStep =
    approved &&
    (detailsQuery.isLoading ||
      detailsQuery.isFetching ||
      kycQuery.isLoading ||
      kycQuery.isFetching);
  const nextStepFailed = approved && (detailsQuery.isError || kycQuery.isError);

  const nextRoute =
    !approved || resolvingNextStep || nextStepFailed
      ? null
      : !detailsQuery.data?.complete
        ? ROUTES.sipAdditionalDetails
        : kycQuery.data?.kycNeeded
          ? ROUTES.digilocker
          : ROUTES.investConfirm;

  const retry = useCallback(async () => {
    if (nextStepFailed) {
      await Promise.all([detailsQuery.refetch(), kycQuery.refetch()]);
      return;
    }
    await start();
  }, [detailsQuery, kycQuery, nextStepFailed, start]);

  return {
    start,
    retry,
    status,
    approved,
    failed: status ? FAILED.has(status) : false,
    failureReason: session.failureReason,
    // One flag for URL fetch, the pending poll, and next-step resolution.
    loading:
      urlMutation.isPending ||
      (shouldPoll && statusQuery.isFetching && !status) ||
      resolvingNextStep,
    pending: sessionMatchesOrder && status !== null && !terminal,
    error:
      error ??
      (nextStepFailed
        ? "AutoPay succeeded, but we couldn't resolve the next step. Tap retry."
        : undefined),
    nextRoute,
  };
}
