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
import { useCallback, useEffect } from 'react';

export interface UseSipInvestmentOrderRouteOptions {
  fallbackToContext?: boolean;
}

/**
 * SIP route contract: the URL owns the order identity, every screen reads the
 * full order back by that ID, and Zustand is only a hydrated mirror of it.
 *
 * There is deliberately no fallback to the persisted *draft*. A draft outlives
 * the order it was written for, so letting it name the order meant a screen
 * entered without a param silently adopted whichever SIP the user last touched
 * — which is how a new SIP at ₹22 became an edit of an order whose mandate was
 * already approved.
 *
 * What an order-scoped screen may fall back to is the setup context
 * (`fallbackToContext`): the id this same flow was last seen with, written here
 * from the route itself and expiring within the day. That is not a guess about
 * which SIP the user means — it is the id we were already carrying, kept so a
 * dropped parameter cannot strand a half-finished setup.
 */
export function useSipInvestmentOrderRoute(
  options: UseSipInvestmentOrderRouteOptions = {},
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

  const investmentOrderId = routeInvestmentOrderId || rememberedOrderId;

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

  /**
   * A context only lasts as long as the setup it belongs to.
   *
   * Once this order is live — or cancelled — it is no longer "the SIP the user
   * is in the middle of", and a later screen entered without a parameter must
   * not inherit it. That matters most for bank setup, which is also entered by
   * the borrow hand-off with no order at all: a finished SIP resurfacing there
   * would push a user into a flow they did not ask for. A failed order is
   * deliberately kept — it is still retryable, and still theirs.
   */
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
    /**
     * This screen was entered without the order it needs, and — where the
     * fallback is enabled — nothing was remembered either. Never true while the
     * context is still being read back, so a screen that ends the flow on a
     * missing id cannot do it on the strength of an unhydrated store.
     */
    missingOrderId: !resolving && investmentOrderId === '',
    /** The persisted context has not been read back yet. */
    resolving,
    /** The id came from the setup context rather than the route. */
    recoveredFromContext: !routeInvestmentOrderId && Boolean(rememberedOrderId),
    order: orderQuery.data,
    orderQuery,
    route,
  };
}
