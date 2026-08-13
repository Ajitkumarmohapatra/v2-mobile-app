import { InvestmentFailedScreen } from '@/components/app/wealth/sip/consent/failure-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';

const FLOW = 'wealth_sip_order';

function SipOrderFailed() {
  const sipOrder = useSipInvestmentOrderRoute({ fallbackToContext: true });

  if (sipOrder.missingOrderId) return <SipOrderMissingState />;

  return (
    <InvestmentFailedScreen
      cancelled={
        String(sipOrder.order?.status ?? '')
          .trim()
          .toLowerCase() === 'order_cancelled'
      }
      investmentOrderId={sipOrder.investmentOrderId}
    />
  );
}

export default function SipOrderFailedScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_order_failed">
      <SipOrderFailed />
    </ErrorBoundary>
  );
}
