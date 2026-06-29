import { posthog } from '@/lib/posthog';
import type { AnalyticsProvider, CleanParams } from '@/analytics/types';

/** PostHog provider backed by the shared client in `lib/posthog`. */
export const posthogProvider: AnalyticsProvider = {
  name: 'posthog',

  init() {
    // Client is constructed eagerly in lib/posthog; nothing to do here.
  },

  track(event, params) {
    posthog.capture(event, params);
  },

  screen(name, params) {
    posthog.screen(name, params);
  },

  identify(userId, traits?: CleanParams) {
    posthog.identify(userId, traits);
  },

  reset() {
    posthog.reset();
  },
};
