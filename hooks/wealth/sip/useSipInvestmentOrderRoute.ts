import { useCallback, useEffect } from 'react';

import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useLocalSearchParams } from 'expo-router';

/**
 * V1-compatible SIP route contract: the URL owns the order identity, every
 * screen reads the full order by that ID, and Zustand is only a hydrated mirror.
 */
export function useSipInvestmentOrderRoute() {
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
  }>();
  const draftOrderId = useInvestmentOrderFlowStore(
    (state) => state.draft?.investmentOrderId,
  );
  const routeOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId,
  );
  const investmentOrderId = routeOrderId || draftOrderId?.trim() || '';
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
