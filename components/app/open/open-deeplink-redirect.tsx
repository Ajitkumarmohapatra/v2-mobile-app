import {
  HOME_SCREEN_PARAM,
  isHomeScreenName,
  LEGACY_HOME_SCREEN_PARAM,
  parseHomeScreen,
} from '@/lib/home/home-screen';
import {
  HANDOFF_PARAM,
  isHandoffSettled,
  startAndroidIntent,
} from '@/lib/navigation/android-app-handoff';
import { setPendingScreenLink } from '@/lib/navigation/pending-screen-link';
import {
  resolveScreenLinkHandoff,
  SCREEN_LINK_PARAM,
  screenLinkTarget,
} from '@/lib/navigation/screen-link';
import { captureReferralFromLink, referralCodeFromParams } from '@/lib/rewards';
import { AppRoute, homeRoute, href } from '@/lib/routes';
import { Redirect, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * `/open` — the one route anything outside the app points at.
 *
 * It started as v1's campaign landing route. `mobile-app-BM` shipped `/open` as
 * the target of every push campaign and marketing link
 * (`https://blinkmoney.in/open?screen=…&ref=…`), and those links are not
 * reissued when a user updates to v2, so without this route a tapped campaign
 * notification lands on a 404 (iOS resolves the universal link by host, so the
 * app opens with nowhere to go) or bounces to the browser (Android, which
 * matches app links by path prefix).
 *
 * It is now also how anything *else* outside the app names a screen — a
 * WhatsApp bot sending someone to their mandate page, a support agent sending a
 * transaction, a CRM email. `/open` carries that because it is already declared
 * as an App Link and a Universal Link, so a new destination needs no native
 * change and works on builds that are already installed. See
 * `lib/navigation/screen-link` for the link shapes and how to mint one.
 *
 * It deliberately makes NO auth decision of its own: `/` already owns that,
 * including the v1-upgrade case where a token survives with no user behind it.
 * Re-deriving "signed in?" here is how this route would reintroduce the very
 * bug the launch gate was fixed for — it would send a half-migrated user to the
 * OTP screen with a live bearer token still on disk. A named screen is
 * therefore *parked* rather than navigated to, and `/` replays it at the one
 * moment it knows nothing else is owed.
 */
export function OpenDeeplinkRedirect({
  pathSegments,
}: {
  /** Extra path under `/open`, for links shaped `/open/<section-or-path>`. */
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

  const target = openLinkTarget(pathSegments, flat);

  /**
   * Resolved once, on the first render: the offer depends on the address bar,
   * and re-resolving it after the fallback navigation has begun would fire a
   * second intent at a browser that is already leaving.
   */
  const [handoff] = useState(() =>
    target
      ? resolveScreenLinkHandoff(target, {
          settled: isHandoffSettled(flat[HANDOFF_PARAM]),
        })
      : ({ kind: 'none' } as const),
  );

  useEffect(() => {
    if (handoff.kind === 'none') return;
    startAndroidIntent(handoff.url);
  }, [handoff]);

  useEffect(() => {
    if (target) setPendingScreenLink(target);
  }, [target]);

  // The browser is on its way to the app or to the fallback URL. Rendering a
  // redirect under it would race that navigation for no gain.
  if (handoff.kind !== 'none') return null;

  if (target) return <Redirect href={href(AppRoute.Home)} />;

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

/**
 * The screen this link names, or `null` when it names a home section instead.
 *
 * `to=` wins over the path, because it is the shape we mint today and the only
 * one that can carry a query of its own. A single path segment that names a
 * section (`/open/refer`) stays a section — those are v1's links and there are
 * live ones in the wild — so only a multi-segment path, or a segment that is no
 * section at all, is read as a route.
 */
function openLinkTarget(
  pathSegments: string[] | undefined,
  flat: Record<string, string>,
): Href | null {
  const explicit = screenLinkTarget(flat[SCREEN_LINK_PARAM]);
  if (explicit) return explicit;

  const segments = pathSegments?.filter(Boolean) ?? [];
  if (!segments.length) return null;
  if (segments.length === 1 && isHomeScreenName(segments[0])) return null;

  return screenLinkTarget(`/${segments.join('/')}`);
}

export default OpenDeeplinkRedirect;
