import { LegacyRouteRedirect } from '@/components/app/_shared/legacy-route-redirect';
import { AppRoute } from '@/lib/routes';

export default function LegacySipConsentRoute() {
  return <LegacyRouteRedirect route={AppRoute.SipConsent} />;
}
