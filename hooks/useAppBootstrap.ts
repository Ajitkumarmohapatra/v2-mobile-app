import { initAnalytics, logEvent } from '@/analytics/analytics';
import {
  initCleverTap,
  installCleverTapCrashHandler,
} from '@/analytics/clevertap';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { startSessionWatch } from '@/analytics/session';
import { initFirebaseRuntime } from '@/config/firebase/bootstrap';
import { ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import { ensureTrackingConsent } from '@/lib/attribution';
import { initLocationContext } from '@/lib/device/location-context';
import { startConnectivityWatch } from '@/lib/device/network';
import { initNotifications } from '@/lib/notifications';
import { getErrorMessage, logError } from '@/lib/observability';
import { initializeSecurity, type SecurityResult } from '@/security/security';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState } from 'react';

export interface BootstrapState {
  ready: boolean;
  error: string | null;
  security: SecurityResult | null;
}

/**
 * Single orchestration point for app start-up. Runs every integration's init
 * in a defined order, then reveals the UI. Mount once from the root layout.
 */
export function useAppBootstrap(): BootstrapState {
  const [state, setState] = useState<BootstrapState>({
    ready: false,
    error: null,
    security: null,
  });

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        startConnectivityWatch();
        // Both feed the analytics base params attached to every event:
        // `startSessionWatch` rolls the session id across foregrounds, and
        // `initLocationContext` warms the position cache. Neither prompts —
        // location only reads a permission the user has already granted.
        startSessionWatch();
        void initLocationContext();
        // 1. Build-time secrets (sync, no network) before anything reads them.
        await SecretsService.load();
        // 2. Firebase (needs firebaseWeb secret on web) — hosts Remote Config.
        await initFirebaseRuntime();
        // 3. Dynamic config: first fetch + start the real-time listener.
        await ConfigService.init();
        // 4. The rest read live config / secrets.
        const security = await initializeSecurity();
        await initAnalytics();
        await initNotifications();

        // CleverTap: init (App Installed is emitted natively on first launch),
        // then route fatal crashes / app faults to the allowed system events.
        await initCleverTap();
        installCleverTapCrashHandler();

        logEvent(ANALYTICS_EVENT_NAMES.APP_OPEN);

        // ATT, at launch and unawaited. It must be raised here — not behind
        // login — so App Review can reach it on a fresh install, and it must
        // not be awaited because the prompt waits for the app to become active
        // and would otherwise hold the splash screen open behind it.
        // `ensureTrackingConsent` is prod-gated and prompts at most once per
        // install; every other consumer reads its cached answer.
        void ensureTrackingConsent();

        if (!cancelled) setState({ ready: true, error: null, security });
      } catch (err) {
        logError('App bootstrap failed', err);
        if (!cancelled)
          setState({
            ready: true,
            error: getErrorMessage(err),
            security: null,
          });
      } finally {
        await SplashScreen.hideAsync().catch(() => undefined);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return state;
}
