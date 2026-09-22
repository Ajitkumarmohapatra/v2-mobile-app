import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import { getErrorStatus } from '@/lib/errors';
import {
  parseSipSetupJourneyParam,
  type SipSetupJourney,
} from '@/lib/navigation/flow-step-policy';
import {
  normalizeInvestmentOrderIdParam,
  sipSetupRoute,
} from '@/lib/wealth/sip-navigation';
import { isSetupIncompleteSipStatus } from '@/lib/wealth/sip-order-status';
import { seedSipResumeDraft } from '@/lib/wealth/sip-resume';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import {
  clearSipOrderContext,
  isSipOrderContextFresh,
  readSipOrderContext,
  readSipOrderJourney,
  rememberSipOrderContext,
  useWealthSipContextStore,
} from '@/store/wealth';
import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

export function useSipInvestmentOrderRoute(
  options: { fallbackToContext?: boolean } = {},
) {
  const params = useLocalSearchParams<{
    investmentOrderId?: string | string[];
    setupJourney?: string | string[];
  }>();
  const routeInvestmentOrderId = normalizeInvestmentOrderIdParam(
    params.investmentOrderId,
  );
  const routeSetupJourney = parseSipSetupJourneyParam(params.setupJourney);
  const fallbackToContext = options.fallbackToContext ?? false;

  const context = useWealthSipContextStore((state) => state.context);
  const contextHydrated = useWealthSipContextStore(
    (state) => state._hasHydrated,
  );
  const rememberedOrderId =
    fallbackToContext && contextHydrated && isSipOrderContextFresh(context)
      ? (context.investmentOrderId?.trim() ?? '')
      : '';

  // Latched: a navigator re-render that momentarily drops the query string
  // must not read as "no order". State rather than a ref so the latch is part
  // of the render and never written during it.
  const [latchedOrderId, setLatchedOrderId] = useState('');
  const resolvedOrderId = routeInvestmentOrderId || rememberedOrderId;
  if (resolvedOrderId && resolvedOrderId !== latchedOrderId) {
    setLatchedOrderId(resolvedOrderId);
  }
  const investmentOrderId = resolvedOrderId || latchedOrderId;

  /**
   * The journey, from the route first and the remembered context second.
   *
   * The fallback is deliberately narrower than the order id's: it is read back
   * only for *this exact order*, so a mandate or DigiLocker return that carries
   * `investmentOrderId` and nothing else recovers its own seven-step bar, while
   * an unrelated order recovers nothing. Latched for the same reason the id is —
   * a navigator re-render that momentarily drops the query string must not swing
   * the progress bar to a shorter ladder mid-screen.
   */
  const [latchedJourney, setLatchedJourney] = useState<
    SipSetupJourney | undefined
  >(undefined);
  const resolvedJourney =
    routeSetupJourney ??
    (contextHydrated && investmentOrderId
      ? readSipOrderJourney(investmentOrderId)
      : undefined);
  if (resolvedJourney && resolvedJourney !== latchedJourney) {
    setLatchedJourney(resolvedJourney);
  }
  const setupJourney = resolvedJourney ?? latchedJourney;

  useEffect(() => {
    if (routeInvestmentOrderId) {
      rememberSipOrderContext(routeInvestmentOrderId, routeSetupJourney);
    }
  }, [routeInvestmentOrderId, routeSetupJourney]);

  const orderQuery = useInvestmentOrderQuery(investmentOrderId, {
    enabled: Boolean(investmentOrderId),
  });
  const orderNotFound =
    Boolean(investmentOrderId) && getErrorStatus(orderQuery.error) === 404;
  const order = orderNotFound ? undefined : orderQuery.data;

  useEffect(() => {
    if (order) seedSipResumeDraft(order);
  }, [order]);

  const orderStatus = order?.status;
  useEffect(() => {
    if (!orderStatus || isSetupIncompleteSipStatus(orderStatus)) return;
    if (readSipOrderContext() !== investmentOrderId) return;
    clearSipOrderContext();
  }, [investmentOrderId, orderStatus]);

  // Forget both routing sources so onboarding cannot resume a vanished order.
  useEffect(() => {
    if (!orderNotFound) return;
    if (readSipOrderContext() === investmentOrderId) clearSipOrderContext();
    useOnboardingBootstrapStore
      .getState()
      .forgetRuntimeOrderEvidence(investmentOrderId);
  }, [investmentOrderId, orderNotFound]);

  const route = useCallback(
    (destination: string) =>
      sipSetupRoute(destination, investmentOrderId, setupJourney),
    [investmentOrderId, setupJourney],
  );

  const resolving =
    fallbackToContext && !contextHydrated && !routeInvestmentOrderId;

  return {
    investmentOrderId,
    setupJourney,
    missingOrderId: !resolving && (investmentOrderId === '' || orderNotFound),
    resolving,
    recoveredFromContext: !routeInvestmentOrderId && Boolean(rememberedOrderId),
    order,
    orderQuery,
    route,
  };
}
