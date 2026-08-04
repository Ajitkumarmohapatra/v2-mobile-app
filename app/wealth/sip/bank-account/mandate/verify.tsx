import { Redirect } from 'expo-router';
import { useEffect } from 'react';

import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import { useWealthMandateSessionStore } from '@/store/wealth';

const FLOW = 'wealth_mandate';

/**
 * Return URL the bank redirects to once AutoPay authorisation finishes.
 *
 * Inside the app's own browser this is intercepted before it loads, so this
 * screen only renders when the redirect escapes to a real browser or a deep
 * link. Either way it decides nothing: the mandate screen owns the outcome and
 * reads it from the status poll, because a redirect is not proof of approval.
 */
function VerifyMandate() {
  const sipOrder = useSipInvestmentOrderRoute();
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);

  useEffect(() => {
    if (!sipOrder.investmentOrderId) return;
    const live = useWealthMandateSessionStore.getState().session;
    // A callback may cold-start the app. Never attach a different order's
    // persisted status to this callback; preserve status only when the session
    // already belongs to the exact order and let the mandate screen re-read it.
    setSession(
      live.investmentOrderId === sipOrder.investmentOrderId
        ? { redirectUrl: null }
        : {
            investmentOrderId: sipOrder.investmentOrderId,
            status: null,
            failureReason: null,
            redirectUrl: null,
            startedAt: Date.now(),
          },
    );
  }, [setSession, sipOrder.investmentOrderId]);

  return <Redirect href={sipOrder.route(AppRoute.SipBankAccountMandate)} />;
}

export default function VerifyMandateScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="verify_mandate">
      <VerifyMandate />
    </ErrorBoundary>
  );
}
