import { LegacyRouteRedirect } from '@/components/app/_shared/legacy-route-redirect';
import {
  appendSearchParams,
  sipCancellationRoute,
  type RouteSearchParams,
} from '@/lib/routes';

function resolveLegacySipCancellation(params: RouteSearchParams) {
  const { id, ...search } = params;
  const sipId = Array.isArray(id) ? (id[0] ?? '') : (id ?? '');
  return appendSearchParams(sipCancellationRoute(sipId), search);
}

export default function LegacySipCancellationRoute() {
  return <LegacyRouteRedirect resolve={resolveLegacySipCancellation} />;
}
