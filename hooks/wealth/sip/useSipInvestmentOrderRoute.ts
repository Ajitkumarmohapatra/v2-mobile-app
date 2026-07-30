import { useCallback, useEffect } from 'react';

import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useLocalSearchParams } from 'expo-router';

interface SipInvestmentOrderRouteOptions {
  /**
   * Whether a persisted draft may supply the order identity when the route does
   * not carry one.
   *
   * Only ever safe on screens that *advance* the order they are pointed at
   * (bank, mandate, KYC, consent) — the onboarding chain drops the query param
   * across some signup steps and would otherwise lose the order entirely.
   *
   * It is never safe on a screen that can *change* the order's setup: there, an
   * inherited ID turns "start a new SIP at ₹22" into "edit the old SIP to ₹22".
   * Those screens pass `false` and require an explicit ID in the route.
   */
  allowDraftFallback?: boolean;
}

/**
 * V1-compatible SIP route contract: the URL owns the order identity, every
 * screen reads the full order by that ID, and Zustand is only a hydrated mirror.
 */
export function useSipInvestmentOrderRoute({
  allowDraftFallback = true,
}: SipInvestmentOrderRouteOptions = {}) {
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
  }>();
  const draftOrderId = useInvestmentOrderFlowStore(
    (state) => state.draft?.investmentOrderId,
  );
  const routeOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId,
  );
  const investmentOrderId =
    routeOrderId || (allowDraftFallback ? draftOrderId?.trim() || '' : '');
  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });

  useEffect(() => {
    if (orderQuery.data) seedSipResumeDraft(orderQuery.data);
  }, [orderQuery.data]);

  const route = useCallback(
    (destination: string) =>
      sipInvestmentOrderRoute(destination, investmentOrderId),
    [investmentOrderId],
  );

  return {
    investmentOrderId,
    order: orderQuery.data,
    orderQuery,
    route,
  };
}
