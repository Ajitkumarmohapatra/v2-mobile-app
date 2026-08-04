import { shouldRouteSipCreationBackToDetails } from '@/api/services/wealth/sip-status-policy';
import type { WealthOrderStatus } from '@/api/types/wealth';
import { AppRoute, href, sipDetailsRoute } from '@/lib/routes';
import type { Href } from 'expo-router';

/**
 * SIP setup screens whose Back action must not depend on whatever route happens
 * to sit underneath them. Most are after bank linkage; selection is included
 * because it can be resumed directly from an order details page.
 *
 * The header button and Android hardware back both `replace` to that order's
 * details page (see {@link sipLockedBackHref}). The iOS swipe would bypass
 * both and pop straight onto a setup screen the order has already moved past,
 * so it is turned off for these routes rather than guarded screen by screen.
 *
 * Route names as `expo-router` knows them, for `Stack.Screen`.
 */
export const SIP_LOCKED_SCREENS = [
  'wealth/bank-account/add/index',
  'wealth/sip/bank-account/select/index',
  'wealth/sip/bank-account/mandate/index',
  'wealth/sip/bank-account/mandate/create',
  'wealth/sip/bank-account/mandate/verify',
  'wealth/sip/bank-account/verify-mandate',
  'wealth/additional-details/index',
  'wealth/additional-details/compliance',
  'wealth/kyc/digilocker/index',
  'wealth/kyc/signature',
  'wealth/sip/consent/index',
] as const;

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
