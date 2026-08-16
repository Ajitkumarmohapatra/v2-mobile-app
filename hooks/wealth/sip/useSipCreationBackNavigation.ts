import { useInvestmentOrderQuery } from '@/api/queries/wealth/useWealthQueries';
import type { WealthOrderStatus } from '@/api/types/wealth';
import { useScreenBack } from '@/hooks/shared';
import { AppRoute, href } from '@/lib/routes';
import {
  getSipCreationBackHref,
  sipLockedBackHref,
} from '@/lib/wealth/sip-back-routing';
import {
  sipSetupStepBackHref,
  type SipSetupBackStep,
} from '@/lib/wealth/sip-setup-back';
import type { Href } from 'expo-router';
import { useMemo } from 'react';

interface SipCreationBackNavigationParams {
  investmentOrderId?: string | null;
  status?: WealthOrderStatus | string | null;
  lockWhileLoading?: boolean;
  /**
   * Which setup step this screen is. Back then names the step before it, from
   * the one chain in {@link sipSetupStepBackHref}, rather than each screen
   * guessing — which is how every one of them ended up on Home, a screen that
   * is behind none of them.
   */
  step?: SipSetupBackStep;
  /**
   * Where Back goes when this order is not locked and the screen is not part of
   * the step chain. One of `step` or `fallbackHref` is required: a setup screen
   * still has to name its destination rather than pop onto whatever the entry
   * path happened to leave behind.
   */
  fallbackHref?: Href;
}

export function useSipCreationBackNavigation({
  investmentOrderId,
  status,
  lockWhileLoading = false,
  step,
  fallbackHref,
}: SipCreationBackNavigationParams) {
  // Caller-supplied only. Reading the persisted draft here meant a locked screen
  // could send Back to a *different* order's details page.
  const orderId = (investmentOrderId ?? '').trim();

  const orderQuery = useInvestmentOrderQuery(orderId, {
    enabled: Boolean(orderId) && !status,
  });
  const resolvedStatus = status ?? orderQuery.data?.status ?? null;
  const statusUnknown = Boolean(orderId) && !status && !orderQuery.data;

  const lockedHref = useMemo(() => {
    const statusBackHref = getSipCreationBackHref({
      status: resolvedStatus,
      investmentOrderId: orderId,
    });
    if (statusBackHref) return statusBackHref;
    // Fail closed: an unresolved status on a protected screen must not fall
    // through to the unlocked target, which would surface a setup screen the
    // user may no longer be allowed to edit.
    if (lockWhileLoading && statusUnknown) return sipLockedBackHref(orderId);
    return null;
  }, [lockWhileLoading, orderId, resolvedStatus, statusUnknown]);

  const stepHref = useMemo(() => {
    if (!step) return null;
    return sipSetupStepBackHref({
      step,
      investmentOrderId: orderId,
      status: resolvedStatus,
      orderUnreadable: Boolean(orderQuery.error),
    });
  }, [orderId, orderQuery.error, resolvedStatus, step]);

  const backHref =
    lockedHref ?? stepHref ?? fallbackHref ?? href(AppRoute.Home);
  // Android hardware back lands where the header button lands — registered by
  // `useScreenBack`, so the two can never diverge.
  const { onBack } = useScreenBack(backHref);

  return {
    locked: Boolean(lockedHref),
    backHref,
    onBack,
    order: orderQuery.data,
    orderQuery,
  };
}
