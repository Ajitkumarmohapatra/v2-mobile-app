import { logError } from '@/lib/observability';
import {
  captureInstallReferralOnce,
  captureReferralFromLink,
} from '@/lib/rewards';
import * as Linking from 'expo-linking';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/**
 * Feeds both automatic referral routes into the capture pipeline.
 *
 * Mounted once from the root layout, above the router and outside every
 * authentication gate. That placement is the point: a referral link can arrive
 * before the session is known, while onboarding is half-finished, or on a cold
 * start whose first render is a redirect — and in all three the code has to be
 * written down before any screen decides what to do with it. Capture here,
 * consume at the mobile-number screen.
 *
 * Nothing here navigates. The link's only payload is the code; where the user
 * belongs is already settled by `app/index.tsx` and the onboarding gate, and a
 * second opinion about that is how a deep link starts stealing journeys.
 */
export function useReferralAttribution(): void {
  useEffect(() => {
    // On web the "deep link" is just the address bar, which `getInitialURL`
    // returns and `parseReferralLink` accepts under the same host rules.
    const linkSource = Platform.OS === 'web' ? 'web_query' : 'deep_link';

    void captureInstallReferralOnce();

    // Cold start: the app was launched *by* the link.
    void Linking.getInitialURL()
      .then((url) => captureReferralFromLink(url, linkSource))
      .catch((error) => logError('initial referral link read failed', error));

    // Warm start: the app was already running when the link was tapped.
    const subscription = Linking.addEventListener('url', ({ url }) => {
      try {
        captureReferralFromLink(url, linkSource);
      } catch (error) {
        logError('referral link capture failed', error);
      }
    });

    return () => subscription.remove();
  }, []);
}
