import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import { Redirect } from 'expo-router';

const FLOW = 'wealth_mandate';

/**
 * Return URL the bank redirects to once AutoPay authorisation finishes.
 *
 * Not a screen — a redirect endpoint, and deliberately the emptiest thing in the
 * flow. Inside the app's own browser this URL is intercepted before it loads, so
 * this only renders when the redirect escapes to a real browser or arrives as a
 * deep link.
 *
 * It decides nothing and writes nothing. A redirect is not proof of approval,
 * and the version of this that *did* write — patching a mandate session on the
 * way through — is how a callback for one order could stamp its status onto
 * another. The init screen reads the outcome from the status endpoint, which is
 * the only thing that knows.
 */
function VerifyMandate() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;
  return <Redirect href={sipOrder.route(AppRoute.SipBankAccountMandate)} />;
}

export default function VerifyMandateScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_callback">
      <VerifyMandate />
    </ErrorBoundary>
  );
}
