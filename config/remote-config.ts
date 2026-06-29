import { ensureFirebaseWebApp } from '@/config/firebase/web';
import { logWarn } from '@/lib/logging';
import {
  fetchAndActivate,
  getRemoteConfig,
  getValue,
  setConfigSettings,
  setDefaults,
} from '@react-native-firebase/remote-config';
import { Platform } from 'react-native';

/**
 * Firebase Remote Config (modular API). Declare every flag default here; typed
 * getters read the activated value and fall back to the default.
 */

export const REMOTE_CONFIG_KEYS = {
  minVersionRequired: 'min_version_required',
  forceUpdate: 'force_update',
  maintenanceMode: 'maintenance_mode',
  firebaseNotificationsEnabled: 'firebase_push_enabled',
} as const;

const DEFAULTS: Record<string, string | number | boolean> = {
  [REMOTE_CONFIG_KEYS.minVersionRequired]: '1.7.0',
  [REMOTE_CONFIG_KEYS.forceUpdate]: false,
  [REMOTE_CONFIG_KEYS.maintenanceMode]: false,
  [REMOTE_CONFIG_KEYS.firebaseNotificationsEnabled]: true,
};

let initPromise: Promise<void> | null = null;

export function initRemoteConfig(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (Platform.OS === 'web') return;
    if (!ensureFirebaseWebApp()) return;
    try {
      const rc = getRemoteConfig();
      await setConfigSettings(rc, {
        minimumFetchIntervalMillis: __DEV__ ? 0 : 60 * 60 * 1000,
        fetchTimeMillis: 10_000,
      });
      await setDefaults(rc, DEFAULTS);
      await fetchAndActivate(rc);
    } catch (err) {
      if (__DEV__) logWarn('[remote-config] init failed', err);
    }
  })();

  return initPromise;
}

function defaultValue(key: string) {
  return DEFAULTS[key];
}

export function getRemoteString(key: string, fallback = ''): string {
  if (Platform.OS === 'web' || !ensureFirebaseWebApp()) {
    const v = defaultValue(key);
    return typeof v === 'string' ? v : fallback;
  }
  try {
    return getValue(getRemoteConfig(), key).asString() || fallback;
  } catch {
    return fallback;
  }
}

export function getRemoteBoolean(key: string, fallback = false): boolean {
  if (Platform.OS === 'web' || !ensureFirebaseWebApp()) {
    const v = defaultValue(key);
    return typeof v === 'boolean' ? v : fallback;
  }
  try {
    return getValue(getRemoteConfig(), key).asBoolean();
  } catch {
    return fallback;
  }
}

export function getRemoteNumber(key: string, fallback = 0): number {
  if (Platform.OS === 'web' || !ensureFirebaseWebApp()) {
    const v = defaultValue(key);
    return typeof v === 'number' ? v : fallback;
  }
  try {
    return getValue(getRemoteConfig(), key).asNumber();
  } catch {
    return fallback;
  }
}
