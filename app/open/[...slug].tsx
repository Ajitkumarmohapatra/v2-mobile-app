import { OpenDeeplinkRedirect } from '@/components/app/open/open-deeplink-redirect';
import { useLocalSearchParams } from 'expo-router';

/**
 * `https://blinkmoney.in/open/<section>` — the path-segment form.
 *
 * Declared in `public/.well-known/apple-app-site-association` as `/open/*` and
 * matched on Android by the `/open` `pathPrefix`, so the OS hands these to the
 * app. Without a catch-all here expo-router has no match and the link dead-ends
 * on a 404 after the app has already opened.
 */
export default function OpenDeeplinkPathScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string | string[] }>();
  const segments = Array.isArray(slug) ? slug : slug ? [slug] : undefined;

  return <OpenDeeplinkRedirect pathSegments={segments} />;
}
