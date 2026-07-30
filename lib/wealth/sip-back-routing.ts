import { shouldRouteSipCreationBackToDetails } from '@/api/services/wealth/sip-status-policy';
import type { WealthOrderStatus } from '@/api/types/wealth';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import type { Href } from 'expo-router';

export function isSipOrderLockedForAmountEdit(
  status: WealthOrderStatus | string | null | undefined,
): boolean {
  return shouldRouteSipCreationBackToDetails(status);
}

/**
 * Where Back goes for an order that is past the setup lock.
 *
 * That order's own details page — never Home, and never a setup screen left on
 * the stack underneath. Home loses the order the user was working on, which is
 * how a locked flow ended up re-entered from the dashboard as if it were new.
 * Home is only the fallback when we do not even know which order this is.
 */
export function getSipCreationBackHref(params: {
  status: WealthOrderStatus | string | null | undefined;
  investmentOrderId?: string | null;
}): Href | null {
  if (!isSipOrderLockedForAmountEdit(params.status)) return null;
  return sipLockedBackHref(params.investmentOrderId);
}

/** Back target for a known-locked order. Fails closed to Home without an ID. */
export function sipLockedBackHref(
  investmentOrderId: string | null | undefined,
): Href {
  const orderId = investmentOrderId?.trim();
  return orderId ? sipDetailsRoute(orderId) : href(AppRoute.Home);
}
