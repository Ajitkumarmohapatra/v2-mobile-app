import type { AnalyticsProvider, CleanParams } from '@/analytics/types';
import { ensureFirebaseWebApp } from '@/config/firebase/web';
import {
  getAnalytics,
  logEvent,
  setAnalyticsCollectionEnabled,
  setUserId,
  setUserProperty,
} from '@react-native-firebase/analytics';
import { Platform } from 'react-native';

/**
 * Firebase Analytics provider (modular API). Firebase enforces strict event
 * names (`^[A-Za-z][A-Za-z0-9_]{0,39}$`); invalid names are skipped.
 */

const FIREBASE_EVENT_NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;

function analyticsInstance() {
  if (Platform.OS === 'web' && !ensureFirebaseWebApp()) return null;
  return getAnalytics();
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
