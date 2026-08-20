import { InvestmentSuccessScreen } from '@/components/app/wealth/sip/consent/success-screen';
import { SipOrderMissingState } from '@/components/app/wealth/sip/sip-order-missing-state';
import { ErrorBoundary } from '@/components/ui-v2/error-boundary';
import { normalizeSipLiveEntry } from '@/lib/wealth/sip-live-entry';
import { normalizeInvestmentOrderIdParam } from '@/lib/wealth/sip-navigation';
import { useLocalSearchParams } from 'expo-router';

const FLOW = 'wealth_sip_order';

/**
 * A live order, reopened after the fact.
 *
 * Unlike the setup screens this one takes no fallback from the stored setup
 * context: that context is cleared once an order goes live, and an entry point
 * that guessed which SIP the user meant would show them the wrong receipt.
 * Without an `order_id` there is nothing to render.
 */
function SipOrderLive() {
  const params = useLocalSearchParams<{
    order_id?: string | string[];
    from?: string | string[];
  }>();
  const investmentOrderId = normalizeInvestmentOrderIdParam(params.order_id);

  if (!investmentOrderId) return <SipOrderMissingState />;

  return (
    <InvestmentSuccessScreen
      entry={normalizeSipLiveEntry(params.from)}
      investmentOrderId={investmentOrderId}
    />
  );
}

export default function SipOrderLiveScreen() {
  return (
    <ErrorBoundary flow={FLOW} screen="sip_order_live">
      <SipOrderLive />
    </ErrorBoundary>
  );
}
