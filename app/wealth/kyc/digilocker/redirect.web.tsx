import { FeedbackState, IconButton } from '@/components/app/_shared';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { Page, PageHeader } from '@/components/ui-v2/page';
import { useScreenBackHandler } from '@/hooks/shared';
import { useKycRedirectFlow } from '@/hooks/wealth/sip/digilocker';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { FAQPage } from '@/lib/faq';
import { useEffect, useState, type CSSProperties } from 'react';
import { Text, View } from 'react-native';

const FLOW = 'wealth_kyc';
const frameStyle: CSSProperties = { border: 0, height: '100%', width: '100%' };

function KycRedirectWebFlow() {
  const { investmentOrderId } = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });
  const flow = useKycRedirectFlow(investmentOrderId);
  const [loaded, setLoaded] = useState(false);
  // Browser back tears the verification session down the same way the header
  // control does, rather than leaving a half-finished KYC behind.
  useScreenBackHandler(flow.cancel);

  useEffect(() => {
    if (!flow.url) return;
    const timer = window.setTimeout(() => setLoaded(true), 4000);
    return () => window.clearTimeout(timer);
  }, [flow.url]);

  if (!flow.url) {
    return (
      <Page>
        <FeedbackState
          actionLabel="Go back"
          description="Restart KYC to generate a fresh verification link."
          title="Verification link unavailable"
          onAction={flow.cancel}
        />
      </Page>
    );
  }

  return (
    <Page contentClassName="p-0" scrollable={false}>
      <PageHeader
        faqPage={FAQPage.KYC_DIGILOCKER}
        pageName={flow.title}
        leftContent={<IconButton variant="back" onPress={flow.cancel} />}
      />
      {!loaded ? (
        <View className="items-center p-4">
          <Text className="text-mobile-body-text leading-[150%] text-text-secondary">
            Loading verification…
          </Text>
        </View>
      ) : null}
      {flow.statusError ? (
        <Text className="bg-semantic-error-bg px-4 py-2 text-center text-mobile-body-text leading-[150%] text-semantic-error">
          {flow.statusError}
        </Text>
      ) : null}
      <iframe
        allow="camera; clipboard-read; clipboard-write"
        src={flow.url}
        style={frameStyle}
        title={flow.title}
        onLoad={() => setLoaded(true)}
      />
    </Page>
  );
}

export default function KycRedirectWebScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="kyc_redirect_web">
      <KycRedirectWebFlow />
    </ErrorBoundary>
  );
}
