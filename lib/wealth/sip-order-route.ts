import {
  SIP_SETUP_JOURNEY_PARAM,
  parseSipSetupJourneyParam,
  type SipSetupJourney,
} from '@/lib/navigation/flow-step-policy';
import type { Href } from 'expo-router';

export const SIP_INVESTMENT_ORDER_QUERY_PARAM = 'investmentOrderId';

export {
  SIP_SETUP_JOURNEY_PARAM,
  parseSipSetupJourneyParam,
  type SipSetupJourney,
};

export function normalizeInvestmentOrderIdParam(
  value: string | string[] | undefined,
): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

function appendParam(route: string, key: string, value: string): string {
  const [, query = ''] = route.split('?');
  if (query && new URLSearchParams(query).has(key)) return route;
  const separator = route.includes('?') ? '&' : '?';
  return `${route}${separator}${key}=${encodeURIComponent(value)}`;
}

export function sipInvestmentOrderRoute(
  route: string,
  investmentOrderId: string,
): Href {
  const orderId = investmentOrderId.trim();
  if (!orderId) return route as Href;
  return appendParam(route, SIP_INVESTMENT_ORDER_QUERY_PARAM, orderId) as Href;
}

export function sipSetupRoute(
  route: string,
  investmentOrderId: string,
  setupJourney?: SipSetupJourney,
): Href {
  const withOrder = String(sipInvestmentOrderRoute(route, investmentOrderId));
  if (!setupJourney) return withOrder as Href;
  return appendParam(withOrder, SIP_SETUP_JOURNEY_PARAM, setupJourney) as Href;
}
