import { LegacyRouteRedirect } from '@/components/app/_shared/legacy-route-redirect';
import { AppRoute } from '@/lib/routes';

export default function LegacySipCreateRoute() {
  return <LegacyRouteRedirect route={AppRoute.SipCreate} />;
}
