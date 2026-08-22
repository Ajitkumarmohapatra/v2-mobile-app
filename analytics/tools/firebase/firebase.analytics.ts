import type { AnalyticsProvider, CleanParams } from '@/analytics/types';
import { ensureFirebaseWebApp } from '@/config/firebase/web';
import {
  getAnalytics,
  getAppInstanceId,
  logEvent,
  setAnalyticsCollectionEnabled,
  setUserId,
  setUserProperty,
} from '@react-native-firebase/analytics';
import { getApps } from '@react-native-firebase/app';
import { Platform } from 'react-native';

/**
 * Firebase Analytics provider (modular API). Firebase enforces strict event
 * names (`^[A-Za-z][A-Za-z0-9_]{0,39}$`); invalid names are skipped.
 */

const FIREBASE_EVENT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

/**
 * Resolve the analytics instance only when a Firebase default app actually
 * exists. This is called from render (screen_view) which can run before the
 * async web init finishes — and on native it must no-op gracefully when the
 * native Firebase module is absent (e.g. Expo Go). Never throws.
 */
function firebaseAppReady(): boolean {
  try {
    return getApps().length > 0;
  } catch {
    return false;
  }
}

function analyticsInstance() {
  if (Platform.OS === 'web') {
    // Web init is synchronous; `true` means the default app exists.
    if (!ensureFirebaseWebApp()) return null;
  } else if (!firebaseAppReady()) {
    // Native default app absent (e.g. Expo Go) — no-op instead of crashing.
    return null;
  }
  try {
    return getAnalytics();
  } catch {
    return null;
  }
}

/**
 * The Firebase app instance id, or `null` when Firebase is unavailable.
 *
 * This is the join key the backend's attribution enricher uses to resolve a
 * Google Ads campaign out of GA4/BigQuery — it is the only identifier that ties
 * an install-referrer record to the GA4 session that carries the campaign. It
 * travels on `POST /leads/install-referrer` as `analyticsInstanceId`.
 *
 * Never throws: on a device with no Firebase app it answers `null`, and the
 * attribution payload simply omits the key rather than sending a placeholder.
 */
export async function getAnalyticsInstanceId(): Promise<string | null> {
  const a = analyticsInstance();
  if (!a) return null;
  try {
    return (await getAppInstanceId(a)) ?? null;
  } catch {
    return null;
  }
}

export const firebaseProvider: AnalyticsProvider = {
  name: 'firebase',

  async init() {
    const a = analyticsInstance();
    if (a) await setAnalyticsCollectionEnabled(a, true);
  },

  track(event, params) {
    if (!FIREBASE_EVENT_NAME.test(event)) return;
    const a = analyticsInstance();
    if (!a) return;
    void logEvent(a, event, params).catch(() => {});
  },

  screen(name, params) {
    const a = analyticsInstance();
    if (!a) return;
    void logEvent(a, 'screen_view', {
      screen_name: name,
      screen_class: name,
      ...params,
    }).catch(() => {});
  },

  identify(userId, traits?: CleanParams) {
    const a = analyticsInstance();
    if (!a) return;
    void setUserId(a, userId).catch(() => {});
    if (traits) {
      for (const [key, value] of Object.entries(traits)) {
        void setUserProperty(a, key, String(value)).catch(() => {});
      }
    }
  },

  reset() {
    const a = analyticsInstance();
    if (!a) return;
    void setUserId(a, null).catch(() => {});
  },
};
