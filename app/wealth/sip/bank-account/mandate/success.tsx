import { router, useIsFocused } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { ActivityIndicator } from 'react-native';

import { useAdditionalDetailsEvaluationQuery } from '@/api/queries/wealth/useWealthQueries';
import { MandateStateScreen } from '@/components/app/wealth/sip/bank-account/mandate/mandate-state-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useMandateSession } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { logApiError } from '@/lib/observability';
import { AppRoute } from '@/lib/routes';
import { MANDATE_COPY } from '@/lib/wealth/mandate-copy';
import { resolvePostMandateRoute } from '@/lib/wealth/sip-stage';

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
  const sipOrder = useSipInvestmentOrderRoute();
  const session = useMandateSession(sipOrder.investmentOrderId);
  const navigated = useRef(false);
  // Only the focused screen hands off; anything else would replace whatever
  // route happens to be above this one.
  const focused = useIsFocused();

  const approved = session.phase === 'approved';
  const orderRoute = sipOrder.route;

  const detailsQuery = useAdditionalDetailsEvaluationQuery({
    enabled: approved,
  });

  // Approval is the point of no return for this step: back is swallowed rather
  // than dropped through to the OS, which would close the app.
  useScreenBackHandler(null);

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

  const nextRoute = approved
    ? resolvePostMandateRoute({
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

  const retry = useCallback(() => void detailsQuery.refetch(), [detailsQuery]);

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  if (!approved) {
    return (
      <Page contentClassName="items-center justify-center">
        <ActivityIndicator size="large" />
      </Page>
    );
  }

  const nextStepFailed = detailsQuery.isError;

  return (
    <MandateStateScreen
      actions={
        nextStepFailed
          ? [
              {
                label: 'Retry',
                loading: detailsQuery.isFetching,
                onPress: retry,
              },
            ]
          : []
      }
      busy={!nextStepFailed && !nextRoute}
      copy={MANDATE_COPY.approved}
      errorLine={
        nextStepFailed
          ? "AutoPay succeeded, but we couldn't resolve the next step. Tap retry."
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
