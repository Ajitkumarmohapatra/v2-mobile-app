import { getApp } from '@react-native-firebase/app';
import perf from '@react-native-firebase/perf';
import remoteConfig from '@react-native-firebase/remote-config';
import { isWeb } from '@/config/env';
import { REMOTE_CONFIG_DEFAULTS } from '@/config/remote-config';
import { logError } from '@/lib/logging';

let initialized = false;

/**
 * Initialize the native Firebase runtime.
 *
 * The Firebase app itself is auto-initialized from the native
 * `google-services.json` / `GoogleService-Info.plist` baked in at build time
 * (see `credentials/firebase/`). This wires up the pieces that need explicit
 * runtime setup: performance monitoring and remote config defaults.
 *
 * Idempotent — safe to call more than once.
 */
export async function initFirebaseRuntime(): Promise<void> {
  if (initialized || isWeb) {
    initialized = true;
    return;
  }

  try {
    // Touch the default app so a misconfigured credential file fails loudly here.
    getApp();

    await perf().setPerformanceCollectionEnabled(true);

    await remoteConfig().setDefaults(REMOTE_CONFIG_DEFAULTS);
    await remoteConfig().setConfigSettings({
      minimumFetchIntervalMillis: 60 * 60 * 1000,
    });
    await remoteConfig().fetchAndActivate();

    initialized = true;
  } catch (err) {
    logError('initFirebaseRuntime failed', err);
  }
}
