import { IconButton, InAppWebView } from '@/components/app/_shared';
import { FeedbackState } from '@/components/app/_shared/feedback-state';
import { Button } from '@/components/ui-v2/button';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageFooter, PageHeader } from '@/components/ui-v2/page';
import { useMandateAuthorizeFlow } from '@/hooks/wealth/sip/bank-account/mandate';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { openSystemBrowser } from '@/lib/navigation/system-browser';
import { Link2Off } from 'lucide-react-native';
import { View } from 'react-native';

const FLOW = 'wealth_mandate';

function MandateAuthorize() {
  const sipOrder = useSipInvestmentOrderRoute();
  const flow = useMandateAuthorizeFlow(sipOrder.investmentOrderId);
  const url = flow.url;
  if (!url) {
    return (
      <Page scrollable={false}>
        <PageHeader
          pageName="E-Mandate"
          leftContent={<IconButton variant="back" onPress={flow.close} />}
        />
        <View className="flex-1 justify-center">
          <FeedbackState
            icon={Link2Off}
            tone="warning"
            title="Link unavailable"
            description="An AutoPay link can only be opened once. Start AutoPay again and we'll generate a fresh one."
          />
        </View>
        <PageFooter>
          <Button size="lg" widthStyle="fill" onPress={flow.close}>
            Back to AutoPay
          </Button>
        </PageFooter>
      </Page>
    );
  }

  return (
    <InAppWebView
      preferInlineFrame
      returnParamKeys={['success', 'ref', 'mandateId', 'status', 'message']}
      returnScheme="blinkmoney"
      title="E-Mandate"
      url={url}
      onComplete={flow.close}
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
