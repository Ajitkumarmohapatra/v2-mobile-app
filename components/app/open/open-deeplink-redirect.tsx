import {
  HOME_SCREEN_PARAM,
  LEGACY_HOME_SCREEN_PARAM,
  parseHomeScreen,
} from '@/lib/home/home-screen';
import { captureReferralFromLink, referralCodeFromParams } from '@/lib/rewards';
import { homeRoute } from '@/lib/routes';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * v1's campaign landing route, kept alive for links that outlived the update.
 *
 * `mobile-app-BM` shipped `/open` as the target of every push campaign and
 * marketing link — `https://blinkmoney.in/open?screen=…&ref=…`. Those links are
 * not reissued when a user updates to v2, so without this route a tapped
 * campaign notification lands on a 404 (iOS resolves the universal link by
 * host, so the app opens with nowhere to go) or bounces to the browser
 * (Android, which matches app links by path prefix).
 *
 * It normalises v1's parameters onto v2's shape and hands straight back to the
 * launch route. It deliberately makes NO auth decision of its own: `/` already
 * owns that, including the v1-upgrade case where a token survives with no user
 * behind it. Re-deriving "signed in?" here is how this route would reintroduce
 * the very bug the launch gate was fixed for — it would send a half-migrated
 * user to the OTP screen with a live bearer token still on disk.
 */
export function OpenDeeplinkRedirect({
  pathSegments,
}: {
  /** Extra path under `/open`, for links shaped `/open/<section>`. */
  pathSegments?: string[];
}) {
  const params = useLocalSearchParams();

  const flat: Record<string, string> = {};
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string') flat[key] = value;
    else if (Array.isArray(value) && typeof value[0] === 'string') {
      flat[key] = value[0];
    }
  }
  const referralCode = referralCodeFromParams(flat);

  useEffect(() => {
    if (!referralCode) return;
    // Through the shared pipeline rather than written directly, so an in-app
    // landing obeys the same "never overwrite a consumed referral" rule as a
    // cold start. The mobile-number screen consumes it from the store, so it
    // does not need to travel on the redirect below.
    captureReferralFromLink(
      `blinkmoney://invite?ref=${encodeURIComponent(referralCode)}`,
      Platform.OS === 'web' ? 'web_query' : 'deep_link',
    );
  }, [referralCode]);

  // Three spellings of the same intent, most specific first: a path segment
  // (`/open/refer`), v2's query parameter, then v1's. `screen` is v1's name and
  // expo-router strips it from href navigations, which is why it is read here
  // and re-emitted as `tab`. Anything unrecognised falls back to the default
  // section rather than 404ing, and an unauthenticated visitor is redirected on
  // to signup by `/` itself.
  const section =
    pathSegments?.[0] ??
    flat[HOME_SCREEN_PARAM] ??
    flat[LEGACY_HOME_SCREEN_PARAM];

  return <Redirect href={homeRoute(parseHomeScreen(section))} />;
}

export default OpenDeeplinkRedirect;
