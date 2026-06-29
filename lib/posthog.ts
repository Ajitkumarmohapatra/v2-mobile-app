import { getRuntimeConfig } from '@/config/env';
import PostHog from 'posthog-react-native';

/**
 * PostHog client instance (product analytics + feature flags).
 *
 * The React context provider is mounted in `app/_layout.tsx`. The analytics
 * facade (`analytics/tools/posthog`) sends events through this same client.
 * Disabled (events dropped) when no key is configured or `posthogEnabled` is
 * false, so dev builds never ship junk to the project.
 */

const { posthogProjectKey, posthogUrl, posthogEnabled } = getRuntimeConfig();

const apiKey = posthogProjectKey || undefined;
const host = posthogUrl || undefined;

export const isPostHogConfigured = Boolean(apiKey) && posthogEnabled;

export const posthog = new PostHog(apiKey ?? 'placeholder_key', {
  ...(host ? { host } : {}),
  disabled: !isPostHogConfigured,
  captureAppLifecycleEvents: false,
  enableSessionReplay: false,
  flushAt: 20,
  flushInterval: 10_000,
  preloadFeatureFlags: true,
  sendFeatureFlagEvent: true,
});
