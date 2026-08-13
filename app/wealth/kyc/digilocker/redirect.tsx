import { InAppWebView } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useScreenBackHandler } from '@/hooks/shared';
import { useKycRedirectFlow } from '@/hooks/wealth/sip/digilocker';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { getKycRedirectCompletionParams } from '@/lib/wealth/kyc-redirect-completion';
import { SafeAreaView } from 'react-native-safe-area-context';

const FLOW = 'wealth_kyc';

function KycRedirectFlow() {
  const { investmentOrderId } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const flow = useKycRedirectFlow(investmentOrderId);
  // Back tears the verification session down the same way the header dismiss
  // does — leaving it open would strand a half-finished KYC behind.
  useScreenBackHandler(flow.cancel);

  if (!flow.url) {
    return (
      <SafeAreaView className="flex-1 bg-bg-card" edges={['top', 'bottom']}>
        <FeedbackState
          actionLabel="Go back"
          description="Restart KYC to generate a fresh verification link."
          title="Verification link unavailable"
          onAction={flow.cancel}
        />
      </SafeAreaView>
    );
  }

  return (
    <InAppWebView
      getCompletionParams={getKycRedirectCompletionParams}
      notice={flow.statusError}
      returnParamKeys={['kycId', 'status']}
      returnScheme="blinkmoney"
      title={flow.title}
      url={flow.url}
      onComplete={flow.finish}
      onDismiss={flow.cancel}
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
