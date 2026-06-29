import { getRuntimeConfig } from '@/config/env';
import { logWarn } from '@/lib/logging';
import {
  initializeAppCheck,
  type AppCheckOptions,
} from '@react-native-firebase/app-check';
import { Platform } from 'react-native';

/**
 * Firebase App Check — attests requests come from a genuine app binary.
 * Modular API. Android uses Play Integrity in prod, the debug provider
 * elsewhere; iOS falls back to the default (App Attest / DeviceCheck).
 * Idempotent.
 */
let initialized = false;

export async function initAppCheck(): Promise<void> {
  if (Platform.OS === 'web' || initialized) return;
  initialized = true;

  try {
    const { appEnv } = getRuntimeConfig();
    const provider: AppCheckOptions['provider'] = {
      providerOptions: {
        android: {
          provider: appEnv === 'prod' ? 'playIntegrity' : 'debug',
        },
      },
    };

    await initializeAppCheck(undefined, {
      provider,
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    if (__DEV__) logWarn('[app-check] init failed', err);
  }
}
