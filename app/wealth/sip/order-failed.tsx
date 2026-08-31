import { InvestmentFailedScreen } from '@/components/app/wealth/sip/consent/failure-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';

const FLOW = 'wealth_sip_order';

function InvestmentOrderFailed() {
  const investmentOrder = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });

  if (investmentOrder.missingOrderId) return <SipOrderMissingState />;

  return (
    <InvestmentFailedScreen
      cancelled={
        String(investmentOrder.order?.status ?? '')
          .trim()
          .toLowerCase() === 'order_cancelled'
      }
      investmentOrderId={investmentOrder.investmentOrderId}
    />
  );
}

export default function InvestmentOrderFailedScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_order_failed">
      <InvestmentOrderFailed />
    </ErrorBoundary>
  );
}
