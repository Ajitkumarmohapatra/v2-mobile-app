import { useCallback, useMemo } from 'react';

import { router, useFocusEffect } from 'expo-router';
import { BackHandler } from 'react-native';

import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthOrderStatus } from '@/api/types/wealth';
import {
  getSipCreationBackHref,
  sipLockedBackHref,
} from '@/lib/wealth/sip-back-routing';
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
    const statusBackHref = getSipCreationBackHref({
      status: resolvedStatus,
      investmentOrderId: orderId,
    });
    if (statusBackHref) return statusBackHref;
    // Fail closed: an unresolved status on a protected screen must not fall
    // through to a plain pop, which would surface a setup screen the user may
    // no longer be allowed to edit.
    if (lockWhileLoading && statusUnknown) return sipLockedBackHref(orderId);
    return null;
  }, [lockWhileLoading, orderId, resolvedStatus, statusUnknown]);

  const onBack = useCallback(() => {
    if (!backHref) return;
    router.replace(backHref);
  }, [backHref]);

  // Android hardware back must land where the header button lands. Without this
  // it pops the stack, and the screen underneath a locked step is a setup
  // screen the order has already moved past.
  useFocusEffect(
    useCallback(() => {
      if (!backHref) return;
      const subscription = BackHandler.addEventListener(
        'hardwareBackPress',
        () => {
          router.replace(backHref);
          return true;
        },
      );
      return () => subscription.remove();
    }, [backHref]),
  );

  return {
    locked: Boolean(backHref),
    backHref,
    onBack: backHref ? onBack : undefined,
    order: orderQuery.data,
    orderQuery,
  };
}
