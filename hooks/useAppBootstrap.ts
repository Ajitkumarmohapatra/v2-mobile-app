import { initAnalytics, logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { initFirebaseRuntime } from '@/config/firebase/bootstrap';
import { getErrorMessage } from '@/lib/errors';
import { logError } from '@/lib/logging';
import { initNotifications } from '@/lib/notifications';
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
        await initFirebaseRuntime();
        const security = await initializeSecurity();
        await initAnalytics();
        await initNotifications();

        logEvent(ANALYTICS_EVENT_NAMES.APP_OPEN);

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
