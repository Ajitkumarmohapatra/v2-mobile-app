import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useMandateAuthorizeFlow } from '@/hooks/wealth/sip/bank-account/mandate';

const FLOW = 'wealth_mandate';

function MandateAuthorize() {
  const flow = useMandateAuthorizeFlow();

  return (
    <InAppWebView
      flow={FLOW}
      notice={flow.statusError}
      screen="mandate_authorize"
      title="Authorise AutoPay"
      unavailableDescription="Go back and start AutoPay again to generate a fresh link."
      url={flow.url}
      onCancel={flow.close}
      onComplete={flow.close}
    />
  );
}

export default function MandateAuthorizeScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="mandate_authorize">
      <MandateAuthorize />
    </ErrorBoundary>
  );
}
