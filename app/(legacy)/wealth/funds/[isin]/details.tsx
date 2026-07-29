import { LegacyRouteRedirect } from '@/components/app/_shared/legacy-route-redirect';
import {
  appendSearchParams,
  fundDetailsRoute,
  type RouteSearchParams,
} from '@/lib/routes';

function resolveLegacyFundDetails(params: RouteSearchParams) {
  const { isin, ...search } = params;
  const fundIsin = Array.isArray(isin) ? (isin[0] ?? '') : (isin ?? '');
  return appendSearchParams(fundDetailsRoute(fundIsin), search);
}

export default function LegacyFundDetailsRoute() {
  return <LegacyRouteRedirect resolve={resolveLegacyFundDetails} />;
}
