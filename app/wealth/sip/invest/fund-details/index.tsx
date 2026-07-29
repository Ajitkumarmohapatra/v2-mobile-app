import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import {
  canonicalIsin,
  isValidIsin,
} from '@/api/services/wealth/fund-details.normalizer';
import { useSipInvestmentOrderRoute } from '@/hooks/wealth/sip/useSipInvestmentOrderRoute';
import { AppRoute, fundDetailsRoute } from '@/lib/routes';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

/**
 * Legacy `?isin=` entry point, kept so existing links and the persisted SIP
 * draft still open a fund. The canonical screen is `/wealth/funds/[isin]/details`.
 */
export default function LegacyFundDetailsRedirect() {
  const sipOrder = useSipInvestmentOrderRoute();
  const params = useLocalSearchParams<{ isin?: string | string[] }>();
  const draftIsin = useInvestmentOrderFlowStore((s) => s.draft?.isin ?? null);
  const hydrated = useInvestmentOrderFlowStore((s) => s._hasHydrated);

  const raw = Array.isArray(params.isin) ? params.isin[0] : params.isin;
  const routeIsin = canonicalIsin(raw);

  // Without a route ISIN the draft is the only other source — wait for it
  // rather than bouncing the user out of a fund they had already picked.
  if (!routeIsin && !hydrated) {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Loading" />;
  }

  const isin = routeIsin || canonicalIsin(draftIsin);
  if (!isValidIsin(isin)) {
    return <Redirect href={sipOrder.route(AppRoute.SipInvestCreate)} />;
  }

  return <Redirect href={sipOrder.route(String(fundDetailsRoute(isin)))} />;
}
