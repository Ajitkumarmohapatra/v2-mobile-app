import analytics from '@react-native-firebase/analytics';
import { isWeb } from '@/config/env';
import type { AnalyticsProvider, CleanParams } from '@/analytics/types';

/** Firebase Analytics provider. No-op on web (native module only). */
export const firebaseProvider: AnalyticsProvider = {
  name: 'firebase',

  async init() {
    if (isWeb) return;
    await analytics().setAnalyticsCollectionEnabled(true);
  },

  track(event, params) {
    if (isWeb) return;
    void analytics().logEvent(event, params);
  },

  screen(name, params) {
    if (isWeb) return;
    void analytics().logScreenView({
      screen_name: name,
      screen_class: name,
      ...params,
    });
  },

  identify(userId, traits?: CleanParams) {
    if (isWeb) return;
    void analytics().setUserId(userId);
    if (traits) {
      for (const [key, value] of Object.entries(traits)) {
        void analytics().setUserProperty(key, String(value));
      }
    }
  },

  reset() {
    if (isWeb) return;
    void analytics().setUserId(null);
  },
};
