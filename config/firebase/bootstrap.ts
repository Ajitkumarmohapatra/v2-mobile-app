import { ensureFirebaseWebApp } from '@/config/firebase/web';
import { initRemoteConfig } from '@/config/remote-config';
import { logWarn } from '@/lib/logging';
import { initAppCheck } from '@/security/app-check';
import {
  getAnalytics,
  setAnalyticsCollectionEnabled,
} from '@react-native-firebase/analytics';
import { getApp } from '@react-native-firebase/app';
import {
  getCrashlytics,
  setCrashlyticsCollectionEnabled,
} from '@react-native-firebase/crashlytics';
import { initializePerformance } from '@react-native-firebase/perf';
import { Platform } from 'react-native';

/**
 * Initialize the Firebase runtime using the modular (v22+) API.
 *
 * Native apps auto-initialize the default app from the `google-services` files
 * baked in at build time (see `credentials/firebase/`). Web initializes from the
 * JS config in `config/env.ts`. App Check runs first so attestation is in place
 * before any Firebase service makes a network request.
 *
 * Idempotent — guarded by a shared promise.
 */
let initPromise: Promise<void> | null = null;

export function initFirebaseRuntime(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS === 'web' && !ensureFirebaseWebApp()) return;

    await initAppCheck();

    try {
      if (Platform.OS === 'web') {
        await setAnalyticsCollectionEnabled(getAnalytics(), true);
        void initRemoteConfig();
        return;
      }

      await Promise.all([
        setCrashlyticsCollectionEnabled(getCrashlytics(), !__DEV__),
        setAnalyticsCollectionEnabled(getAnalytics(), true),
        initializePerformance(getApp(), { dataCollectionEnabled: !__DEV__ }),
      ]);
    } catch (err) {
      if (__DEV__) logWarn('[firebase] toggle collection failed', err);
    }

    void initRemoteConfig();
  })();

  return initPromise;
}
