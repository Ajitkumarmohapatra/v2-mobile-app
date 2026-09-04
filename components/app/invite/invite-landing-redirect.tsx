import {
  appStoreInviteUrl,
  captureReferralFromLink,
  playStoreInviteUrl,
  referralCodeFromParams,
} from '@/lib/rewards';
import { AppRoute, href } from '@/lib/routes';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Platform, View } from 'react-native';

/**
 * Where a shared referral link lands.
 *
 * On a device with the app installed the OS resolves the link to this route
 * (Android App Link / iOS Universal Link) and `useReferralAttribution` has
 * usually already captured the code from the launch URL — this screen re-reads
 * it from the router's own params so the capture does not depend on which of
 * the two saw the URL first, then hands the user back to the launch route,
 * which already knows whether they are signing up or signed in.
 *
 * The iOS half of that only works because `blinkmoney.in` publishes an
 * `apple-app-site-association` naming `/invite` (in the `website` repo, under
 * `public/.well-known/`). Without it iOS treats the link as an ordinary web URL
 * and this screen is never reached — the referral falls to the browser instead.
 *
 * On the web this route is a fallback. The marketing site serves its own
 * `/invite` page, which forwards to the right store without loading the app
 * bundle; anyone who reaches the bundle anyway gets the same redirect a beat
 * later.
 */
export function InviteLandingRedirect({
  pathCode,
}: {
  /** Code from the path form of the link, `/invite/ABC123`. */
  pathCode?: string;
}) {
  const params = useLocalSearchParams();

  useEffect(() => {
    const flat: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string') flat[key] = value;
      else if (Array.isArray(value) && typeof value[0] === 'string') {
        flat[key] = value[0];
      }
    }

    // The query form is what we mint, so it wins; the path form is only ever a
    // hand-written or shortened link.
    const code =
      referralCodeFromParams(flat) ||
      referralCodeFromParams({ ref: pathCode ?? '' });
    if (!code) return;

    // Routed back through the shared pipeline rather than written directly, so
    // an in-app landing obeys the same "never overwrite a consumed referral"
    // rules as the cold-start path.
    captureReferralFromLink(
      `blinkmoney://invite?ref=${encodeURIComponent(code)}`,
      Platform.OS === 'web' ? 'web_query' : 'deep_link',
    );

    if (Platform.OS === 'web') {
      const store = /android/i.test(globalThis.navigator?.userAgent ?? '')
        ? playStoreInviteUrl(code)
        : appStoreInviteUrl(code);
      globalThis.location?.replace(store);
    }
  }, [params, pathCode]);

  // Consuming the code is the mobile-number screen's job; this route only ever
  // sends the user to the app's normal entry point.
  if (Platform.OS === 'web') {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Opening" />;
  }

  return <Redirect href={href(AppRoute.Home)} />;
}

export default InviteLandingRedirect;
