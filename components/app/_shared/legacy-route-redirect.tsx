import {
  routeWithParams,
  type RouteSearchParams,
  type StaticAppRoute,
} from '@/lib/routes';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';

interface LegacyRouteRedirectProps {
  route?: StaticAppRoute;
  resolve?: (params: RouteSearchParams) => Href;
}

/** Keeps old deep links working while replacing their URL with the new route. */
export function LegacyRouteRedirect({
  route,
  resolve,
}: LegacyRouteRedirectProps) {
  const params = useLocalSearchParams() as RouteSearchParams;
  const target = resolve?.(params) ?? (route && routeWithParams(route, params));
  if (!target) return null;
  return <Redirect href={target} />;
}
