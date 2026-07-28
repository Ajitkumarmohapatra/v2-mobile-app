import { shouldRouteSipCreationBackToDetails } from '@/api/services/wealth/sip-status-policy';
import type { WealthOrderStatus } from '@/api/types/wealth';
import { AppRoute, href } from '@/lib/routes';
import type { Href } from 'expo-router';

export function isSipOrderLockedForAmountEdit(
  status: WealthOrderStatus | string | null | undefined,
): boolean {
  return shouldRouteSipCreationBackToDetails(status);
}

export function getSipCreationBackHref(params: {
  status: WealthOrderStatus | string | null | undefined;
}): Href | null {
  if (!isSipOrderLockedForAmountEdit(params.status)) return null;
  return href(AppRoute.Home);
}
