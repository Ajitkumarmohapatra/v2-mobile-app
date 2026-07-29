import { InAppWebView } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useMandateAuthorizeFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { SafeAreaView } from 'react-native-safe-area-context';

const FLOW = 'wealth_mandate';

function MandateAuthorize() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useMandateAuthorizeFlow(sipOrder.investmentOrderId);
  const url = flow.url;

  if (!url) {
    return (
      <SafeAreaView className="flex-1 bg-bg-card" edges={['top', 'bottom']}>
        <FeedbackState
          actionLabel="Go back"
          description="Go back and start AutoPay again to generate a fresh link."
          title="Link unavailable"
          onAction={flow.close}
        />
      </SafeAreaView>
    );
  }

  return (
    <InAppWebView
      notice={flow.statusError}
      preferInlineFrame
      returnParamKeys={['success', 'ref', 'mandateId', 'status', 'message']}
      returnScheme="blinkmoney"
      title="E-Mandate"
      url={url}
      onComplete={() => void flow.refreshStatus()}
      onContinueInBrowser={async () => {
        await openSystemBrowser(url);
      }}
      onDismiss={flow.close}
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
