import { useCallback, useEffect } from 'react';

import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import { useLocalSearchParams } from 'expo-router';

/**
 * SIP route contract: the URL owns the order identity, every screen reads the
 * full order back by that ID, and Zustand is only a hydrated mirror of it.
 *
 * There is deliberately no fallback to the persisted draft. A draft outlives the
 * order it was written for, so letting it name the order meant a screen entered
 * without a param silently adopted whichever SIP the user last touched — which
 * is how a new SIP at ₹22 became an edit of an order whose mandate was already
 * approved. A missing param is a broken entry point, and callers surface it via
 * `missingOrderId` rather than guessing.
 */
export function useSipInvestmentOrderRoute() {
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
  }>();
  const investmentOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId,
  );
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
    /** True when this screen was entered without the order it needs. */
    missingOrderId: investmentOrderId === '',
    order: orderQuery.data,
    orderQuery,
    route,
  };
}
