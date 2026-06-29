import { getRuntimeConfig } from '@/config/env';
import PostHog from 'posthog-react-native';

/**
 * PostHog client instance (product analytics + feature flags).
 *
 * The React context provider is mounted in `app/_layout.tsx`. The analytics
 * facade (`analytics/tools/posthog`) sends events through this same client.
 */

const { posthog: cfg } = getRuntimeConfig();

export const posthog = new PostHog(cfg.apiKey, {
  host: cfg.host,
  enableSessionReplay: false,
  // Events are dispatched explicitly through the analytics facade.
  captureAppLifecycleEvents: false,
});
