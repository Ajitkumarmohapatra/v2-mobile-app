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
 * On the web this route is a fallback. `public/invite/index.html` is a static
 * page that redirects to the right store without loading the app bundle and is
 * served in preference to this route; anyone who reaches the bundle anyway gets
 * the same redirect a beat later.
 */
export default function InviteScreen() {
  const params = useLocalSearchParams();

  useEffect(() => {
    const flat: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === 'string') flat[key] = value;
      else if (Array.isArray(value) && typeof value[0] === 'string') {
        flat[key] = value[0];
      }
    }

    const code = referralCodeFromParams(flat);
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
  }, [params]);

  // Consuming the code is the mobile-number screen's job; this route only ever
  // sends the user to the app's normal entry point.
  if (Platform.OS === 'web') {
    return <View className="flex-1 bg-bg-page" accessibilityLabel="Opening" />;
  }

  return <Redirect href={href(AppRoute.Home)} />;
}
