import { useCallback, useMemo } from 'react';

import { router } from 'expo-router';

import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthOrderStatus } from '@/api/types/wealth';
import { AppRoute, href } from '@/lib/routes';
import { getSipCreationBackHref } from '@/lib/wealth/sip-back-routing';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

interface SipCreationBackNavigationParams {
  investmentOrderId?: string | null;
  status?: WealthOrderStatus | string | null;
  lockWhileLoading?: boolean;
}

export function useSipCreationBackNavigation({
  investmentOrderId,
  status,
  lockWhileLoading = false,
}: SipCreationBackNavigationParams = {}) {
  const draftOrderId = useInvestmentOrderFlowStore(
    (state) => state.draft?.investmentOrderId,
  );
  const orderId = (investmentOrderId ?? draftOrderId ?? '').trim();

  const orderQuery = useInvestmentOrderQuery(orderId, {
    enabled: Boolean(orderId) && !status,
  });
  const resolvedStatus = status ?? orderQuery.data?.status ?? null;
  const statusUnknown = Boolean(orderId) && !status && !orderQuery.data;

  const backHref = useMemo(() => {
    const statusBackHref = getSipCreationBackHref({ status: resolvedStatus });
    if (statusBackHref) return statusBackHref;
    if (lockWhileLoading && statusUnknown) return href(AppRoute.Home);
    return null;
  }, [lockWhileLoading, resolvedStatus, statusUnknown]);

  const onBack = useCallback(() => {
    if (!backHref) return;
    router.replace(backHref);
  }, [backHref]);

  return {
    locked: Boolean(backHref),
    backHref,
    onBack: backHref ? onBack : undefined,
    order: orderQuery.data,
    orderQuery,
  };
}
