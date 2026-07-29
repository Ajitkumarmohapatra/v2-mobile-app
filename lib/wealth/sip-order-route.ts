import type { Href } from 'expo-router';

export const SIP_INVESTMENT_ORDER_QUERY_PARAM = 'investmentOrderId';

export function normalizeInvestmentOrderIdParam(
  value: string | string[] | undefined,
): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

/** Carry the backend order identity through every screen in SIP setup. */
export function sipInvestmentOrderRoute(
  route: string,
  investmentOrderId: string,
): Href {
  const orderId = investmentOrderId.trim();
  if (!orderId) return route as Href;
  const separator = route.includes('?') ? '&' : '?';
  return `${route}${separator}${SIP_INVESTMENT_ORDER_QUERY_PARAM}=${encodeURIComponent(orderId)}` as Href;
}
