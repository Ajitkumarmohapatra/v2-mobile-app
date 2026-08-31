import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBackHandler } from '@/hooks/shared';
import {
  useMandateBank,
  useMandateSession,
} from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { MANDATE_COPY } from '@/lib/wealth/mandate-copy';
import { sipLockedBackHref } from '@/lib/wealth/sip-back-routing';
import { returnToScreen } from '@/lib/wealth/sip-navigation';
import { resolveVerificationRoute } from '@/lib/wealth/sip-stage';
import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'wealth_mandate';

/** Long enough for the approval to register as an outcome, not a flash. */
const HANDOFF_DELAY_MS = 1200;

/**
 * Screen 4 of 5 — **AutoPay approved**.
 *
 * Confirms the one thing the user was waiting on, then resolves where SIP setup
 * continues and hands off.
 *
 * Only the details gate is read here. KYC is resolved one screen later by the
 * readiness step — after `POST /wealth/pre-verification` has refreshed the
 * investor readiness that gate is computed from, and after it has re-entered
 * core-server's FP onboarding chain. Reading KYC here decided the step from a
 * stale answer, and a gate that 404s (no investor-readiness row yet) blocked the
 * screen that creates one.
 */
function MandateSuccess() {
  // No setup-context fallback: this screen hands off by itself, on a timer, so
  // it may only ever act on an order it was actually given. Both callers (the
  // init screen and the failure screen) route here with the id; a param-less
  // entry is a deep link, and a deep link must not walk a user into the rest of
  // a SIP's setup.
  const sipOrder = useSipInvestmentOrderRoute();
  const session = useMandateSession(sipOrder.investmentOrderId);
  // Display only — names the account the approved mandate is now tied to.
  const bank = useMandateBank(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  // Only the focused screen hands off; anything else would replace whatever
  // route happens to be above this one.
  const focused = useIsFocused();

  const approved = session.phase === 'approved';
  const orderRoute = sipOrder.route;

  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });

  const nextStepFailed = detailsQuery.isError;
  // This is a financial navigation gate, so cached data may keep the approved
  // outcome visible but cannot arm a handoff while its fresh read is still in
  // flight or has failed. A failed background refresh also tears down any
  // timer that was armed from an earlier successful result.
  const nextStepResolved =
    !detailsQuery.isFetching &&
    !detailsQuery.isError &&
    detailsQuery.data !== undefined;

  /**
   * Approval is the point of no return, so Back is swallowed rather than
   * dropped through to the OS, which would close the app mid-flow.
   *
   * Except when the next step cannot be resolved. Then the only control on
   * screen is a retry against a read that is failing, and swallowing Back on
   * top of that leaves the user with no way off the screen at all — for a step
   * that has already *succeeded*. AutoPay is done and recorded server-side; the
   * SIP's own page can resume it whenever the gate recovers.
   */
  const leave = useCallback(() => {
    returnToScreen(sipLockedBackHref(sipOrder.investmentOrderId));
  }, [sipOrder.investmentOrderId]);

  useScreenBackHandler(
    sipOrder.missingOrderId ? undefined : nextStepFailed ? leave : null,
  );

  useEffect(() => {
    if (!detailsQuery.error) return;
    logApiError(detailsQuery.error, {
      api: 'wealth/additional-details/evaluation',
      flow: FLOW,
      screen: 'mandate_success',
      action: 'resolve_next_step',
      safePayload: { investment_order_id: sipOrder.investmentOrderId },
    });
  }, [detailsQuery.error, sipOrder.investmentOrderId]);

  const nextRoute =
    approved && nextStepResolved
      ? resolveVerificationRoute({
          additionalDetailsComplete: detailsQuery.data?.complete ?? null,
        })
      : null;

  useEffect(() => {
    if (navigated.current || !focused) return;

    /**
     * Deep-linked or re-entered without an approval behind it. The status
     * endpoint is the authority, so anything else goes back to the screen that
     * owns the wait rather than showing an approval that did not happen.
     */
    if (!approved && session.phase !== 'loading') {
      navigated.current = true;
      router.replace(
        orderRoute(
          session.phase === 'order_closed'
            ? AppRoute.SipOrderFailed
            : session.phase === 'failed'
              ? AppRoute.SipBankAccountMandateFailed
              : AppRoute.SipBankAccountMandate,
        ),
      );
      return;
    }

    if (!nextRoute) return;
    const timer = setTimeout(() => {
      if (navigated.current) return;
      navigated.current = true;
      router.replace(orderRoute(nextRoute));
    }, HANDOFF_DELAY_MS);
    return () => clearTimeout(timer);
  }, [approved, focused, nextRoute, orderRoute, session.phase]);

  /**
   * Re-read the gate, and say so when the answer has not changed.
   *
   * A retry that silently returns the same failure is indistinguishable from a
   * button that does nothing — the spinner is gone by the time the user looks
   * for it, and the error line still reads exactly as it did before the tap.
   */
  const [retrying, setRetrying] = useState(false);
  const [retriedAt, setRetriedAt] = useState<number | null>(null);
  const retry = useCallback(async () => {
    setRetrying(true);
    try {
      await detailsQuery.refetch();
      setRetriedAt(Date.now());
    } finally {
      setRetrying(false);
    }
  }, [detailsQuery]);

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  /*
    Until the approval is read back this screen has nothing to confirm, so it
    waits under its skeleton — inside the same page it will settle into, never a
    separate one, which is what used to remount the whole frame on arrival.
  */

  return (
    <MandateStateScreen
      actions={
        approved && nextStepFailed
          ? [
              {
                label: 'Retry',
                loading: retrying,
                onPress: () => void retry(),
              },
              {
                label: 'Back to this SIP',
                variant: 'secondary',
                onPress: leave,
              },
            ]
          : []
      }
      bank={bank}
      busy={approved && !nextStepFailed && !nextRoute}
      copy={approved ? MANDATE_COPY.approved : undefined}
      loading={!approved}
      errorLine={
        approved && nextStepFailed
          ? "AutoPay succeeded, but we couldn't resolve the next step."
          : undefined
      }
      faqPage={FAQPage.MANDATE_SUCCESS}
      noticeLine={
        approved && nextStepFailed && retriedAt
          ? 'Checked again just now — still no answer. Your AutoPay is set up either way; you can pick this SIP up from its own page.'
          : undefined
      }
    />
  );
}

export default function MandateSuccessScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_success">
      <MandateSuccess />
    </ErrorBoundary>
  );
}
