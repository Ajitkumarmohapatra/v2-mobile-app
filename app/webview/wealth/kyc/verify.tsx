import {
  AppRoute,
  href,
  routeWithSearchParams,
  type RouteSearchParams,
} from '@/lib/routes';
import { Redirect, useLocalSearchParams } from 'expo-router';

export default function WealthKycVerifyWebViewRoute() {
  const params = useLocalSearchParams() as RouteSearchParams;
  return (
    <Redirect
      href={routeWithSearchParams(
        href(AppRoute.WealthKycDigilockerRedirect),
        params,
      )}
    />
  );
}
