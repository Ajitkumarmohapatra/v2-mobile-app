import { ensureFirebaseWebApp } from '@/config/firebase/web';
import { logWarn } from '@/lib/observability';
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
 * Analytics collection is NOT toggled here on any platform: `initAnalytics()`
 * (run right after this in `useAppBootstrap`) does it via `firebaseProvider`,
 * which guards `getAnalytics()` per-call and no-ops instead of throwing — the
 * RNFB web shim can miss the just-registered default app on a fresh load.
 *
 * Idempotent — guarded by a shared promise.
 */
let initPromise: Promise<void> | null = null;

export function initFirebaseRuntime(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS === 'web' && !ensureFirebaseWebApp()) return;

    await initAppCheck();

    if (Platform.OS === 'web') return;

    try {
      await Promise.all([
        setCrashlyticsCollectionEnabled(getCrashlytics(), !__DEV__),
        setAnalyticsCollectionEnabled(getAnalytics(), true),
        initializePerformance(getApp(), { dataCollectionEnabled: !__DEV__ }),
      ]);
    } catch (err) {
      if (__DEV__) logWarn('[firebase] toggle collection failed', err);
    }
    // Remote Config is started by ConfigService.init() from useAppBootstrap,
    // after Firebase is ready.
  })();

  return initPromise;
}
