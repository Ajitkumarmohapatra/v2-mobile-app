import { getAppEnv } from '@/config/env';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import PostHog from 'posthog-react-native';

/**
 * PostHog client instance (product analytics + feature flags).
 *
 * The React context provider is mounted in `app/_layout.tsx`. The analytics
 * facade (`analytics/tools/posthog`) sends events through this same client.
 *
 * Key/host are build-time (SecretsService — publishable, baked). The on/off
 * gate (`posthog_enabled`) is operational config; it is read once here at
 * construct time because the PostHog client cannot be re-keyed after creation.
 */

const apiKey = SecretsService.get('posthogProjectKey') || undefined;
const host = SecretsService.get('posthogUrl') || undefined;
// Fall back to the env posture, not to `true` — a cache miss in uat must not
// start shipping events to the production project.
const posthogEnabled = ConfigService.getBool(
  CONFIG_KEYS.posthogEnabled,
  getAppEnv() === 'prod',
);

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
