import { posthog } from '@/analytics/posthog';
import type { AnalyticsProvider, CleanParams } from '@/analytics/types';

/** PostHog provider backed by the shared client in `lib/posthog`. */
export const posthogProvider: AnalyticsProvider = {
  name: 'posthog',

  init() {
    // Client is constructed eagerly in lib/posthog; nothing to do here.
  },

  track(event, params) {
    try {
      posthog.capture(event, params);
    } catch {
      /* swallow — analytics must never break a flow */
    }
  },

  screen(name, params) {
    try {
      posthog.screen(name, params);
    } catch {
      /* noop */
    }
  },

  identify(userId, traits?: CleanParams) {
    try {
      posthog.identify(userId, traits ? { $set: traits } : undefined);
    } catch {
      /* noop */
    }
  },

  reset() {
    try {
      posthog.reset();
    } catch {
      /* noop */
    }
  },
};
