import { InAppWebView } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useKycRedirectFlow } from '@/hooks/wealth/sip/digilocker';

const FLOW = 'wealth_kyc';

function KycRedirectFlow() {
  const flow = useKycRedirectFlow();

  return (
    <InAppWebView
      flow={FLOW}
      notice={flow.statusError}
      screen="kyc_redirect"
      title={flow.title}
      unavailableDescription="Restart KYC to generate a fresh verification link."
      url={flow.url}
      onCancel={flow.cancel}
      onComplete={flow.finish}
    />
  );
}

export default function KycRedirectScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="kyc_redirect">
      <KycRedirectFlow />
    </ErrorBoundary>
  );
}
