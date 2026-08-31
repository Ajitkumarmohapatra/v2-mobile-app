import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import {
  normalizeInvestmentOrderIdParam,
  sipInvestmentOrderRoute,
} from '@/lib/wealth/sip-navigation';
import { isSetupIncompleteSipStatus } from '@/lib/wealth/sip-order-status';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import {
  clearSipOrderContext,
  isSipOrderContextFresh,
  readSipOrderContext,
  rememberSipOrderContext,
  useWealthSipContextStore,
} from '@/store/wealth';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';

export function useSipInvestmentOrderRoute(
  options: { fallbackToContext?: boolean } = {},
) {
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
  }>();
  const routeInvestmentOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId,
  );
  const fallbackToContext = options.fallbackToContext ?? false;

  const context = useWealthSipContextStore((state) => state.context);
  const contextHydrated = useWealthSipContextStore(
    (state) => state._hasHydrated,
  );
  const rememberedOrderId =
    fallbackToContext && contextHydrated && isSipOrderContextFresh(context)
      ? (context.investmentOrderId?.trim() ?? '')
      : '';

  const latchedOrderId = useRef('');
  const resolvedOrderId = routeInvestmentOrderId || rememberedOrderId;
  if (resolvedOrderId) latchedOrderId.current = resolvedOrderId;
  const investmentOrderId = resolvedOrderId || latchedOrderId.current;

  useEffect(() => {
    if (routeInvestmentOrderId) {
      rememberSipOrderContext(routeInvestmentOrderId);
    }
  }, [routeInvestmentOrderId]);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });

  useEffect(() => {
    if (orderQuery.data) seedSipResumeDraft(orderQuery.data);
  }, [orderQuery.data]);

  const orderStatus = orderQuery.data?.status;
  useEffect(() => {
    if (!orderStatus || isSetupIncompleteSipStatus(orderStatus)) return;
    if (readSipOrderContext() !== investmentOrderId) return;
    clearSipOrderContext();
  }, [investmentOrderId, orderStatus]);

  const route = useCallback(
    (destination: string) =>
      sipInvestmentOrderRoute(destination, investmentOrderId),
    [investmentOrderId],
  );

  const resolving =
    fallbackToContext && !contextHydrated && !routeInvestmentOrderId;

  return {
    investmentOrderId,
    missingOrderId: !resolving && investmentOrderId === '',
    resolving,
    recoveredFromContext: !routeInvestmentOrderId && Boolean(rememberedOrderId),
    order: orderQuery.data,
    orderQuery,
    route,
  };
}
