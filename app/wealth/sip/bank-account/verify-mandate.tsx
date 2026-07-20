import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { AppRoute, href } from '@/lib/routes';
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
  const { investmentOrderId } = useLocalSearchParams<{
    investmentOrderId?: string;
  }>();
  const setSession = useWealthMandateSessionStore((s) => s.setMandateSession);

  useEffect(() => {
    const orderId = Array.isArray(investmentOrderId)
      ? investmentOrderId[0]
      : investmentOrderId;
    if (!orderId?.trim()) return;
    // Only adopt the order id. The status is left alone so the mandate screen
    // polls for the real one rather than trusting the redirect.
    setSession({ investmentOrderId: orderId.trim() });
  }, [investmentOrderId, setSession]);

  return <Redirect href={href(AppRoute.SipBankAccountMandate)} />;
}

export default function VerifyMandateScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="verify_mandate">
      <VerifyMandate />
    </ErrorBoundary>
  );
}
