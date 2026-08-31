import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute } from '@/lib/routes';
import { Redirect } from 'expo-router';

const FLOW = 'wealth_sip_payment';

function PaymentStatusCallback() {
  const investmentOrder = useSipInvestmentOrderRoute({
    fallbackToContext: true,
  });

  if (investmentOrder.missingOrderId) {
    return <SipOrderMissingState isSip={false} />;
  }
  return <Redirect href={investmentOrder.route(AppRoute.SipPayment)} />;
}

export default function PaymentStatusCallbackScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_payment_callback">
      <PaymentStatusCallback />
    </ErrorBoundary>
  );
}
