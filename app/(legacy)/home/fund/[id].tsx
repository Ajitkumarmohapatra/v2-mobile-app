import { LegacyRouteRedirect } from '@/components/app/_shared/legacy-route-redirect';
import {
  appendSearchParams,
  sipDetailsRoute,
  type RouteSearchParams,
} from '@/lib/routes';

function resolveLegacySipDetails(params: RouteSearchParams) {
  const { id, ...search } = params;
  const sipId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  return appendSearchParams(sipDetailsRoute(sipId), search);
}

export default function LegacySipDetailsRoute() {
  return <LegacyRouteRedirect resolve={resolveLegacySipDetails} />;
}
