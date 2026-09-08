import { getMetaAnonymousId } from '@/analytics/tools/meta/meta.analytics';
import { registerDeviceApi } from '@/api/services/users.service';
import { getAppEnv, getAppVersion } from '@/config/env';
import { getDeviceContext } from '@/lib/device/device-info';
import { logDebug, logError } from '@/lib/observability';
import { getAndroidAdvertisingId } from '@/modules/ad-services';
import { Dimensions, PixelRatio, Platform } from 'react-native';
import {
  createDeviceAttributionReporter,
  type DeviceAttributionContext,
} from './device-attribution-core';
import { ensureTrackingConsent } from './tracking-consent';

/**
 * Register this device's ad identifiers once the user is signed in.
 *
 * This is the join between an ad click and a real account: the Meta anonymous
 * ID and the platform advertising ID let the backend match a conversion back to
 * the campaign that produced the install, which the install referrer alone
 * cannot do for a user who signed up days later.
 */

/**
 * The advertising ID, but only where the user has actually allowed it.
 *
 * On Android the consent check lives in the native module (limit-ad-tracking).
 * On iOS it is ATT — and this function no longer prompts. `ensureTrackingConsent`
 * owns the prompt and raises it at launch, so by the time a signed-in user
 * reaches here the answer is already settled and cached. Asking from two places
 * is what let the prompt fire before the app was active and get silently
 * denied by iOS.
 */
async function getConsentedAdvertisingId(): Promise<string | null | undefined> {
  if (Platform.OS === 'android') return getAndroidAdvertisingId();
  if (Platform.OS !== 'ios') return undefined;

  const granted = await ensureTrackingConsent();
  if (!granted) return undefined;

  // Imported lazily so an OTA running on an older binary without this native
  // module still reports the Meta anonymous ID instead of crashing.
  const TrackingTransparency = await import('expo-tracking-transparency');
  return TrackingTransparency.getAdvertisingId();
}

const deviceAttributionReporter = createDeviceAttributionReporter({
  getAnonymousId: getMetaAnonymousId,
  getAdvertisingId: getConsentedAdvertisingId,
  registerDevice: registerDeviceApi,
  logAnonymousId: (anonId) =>
    logDebug('[device-attribution] Meta anonymous ID', anonId),
  logSuccess: (response) =>
    logDebug('[device-attribution] registration response', response),
  logFailure: (error) => logError('device attribution reporting failed', error),
});

type DeviceDescriptors = Omit<
  DeviceAttributionContext,
  'platform' | 'appVersion'
>;

/** `getDeviceContext` fills unknown fields with the literal 'unknown'. */
function meaningful(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed.toLowerCase() === 'unknown') return undefined;
  return trimmed;
}

/**
 * Handset descriptors for Meta's server-side `extinfo` array.
 *
 * Every read is guarded on its own. This runs inside the same call that
 * registers the Meta anonymous ID — the one identifier attribution genuinely
 * cannot work without — so a throw from `Intl` on a Hermes build without full
 * ICU, or from a native screen read, must cost us that field and nothing else.
 *
 * None of this identifies a person: model, OS, locale and screen size are
 * shared by millions of handsets, which is what makes them safe to forward to
 * an ads destination while still letting Meta match a device.
 */
function getDeviceDescriptors(): DeviceDescriptors {
  const descriptors: DeviceDescriptors = {};

  try {
    const device = getDeviceContext();
    descriptors.buildVersion = meaningful(device.build_version);
    descriptors.osVersion = meaningful(device.os_version);
    descriptors.deviceModel = meaningful(device.device_model);
  } catch {
    // expo-device is missing on this binary; the rest is still worth sending.
  }

  try {
    const { width, height } = Dimensions.get('window');
    descriptors.screenWidth = Math.round(width);
    descriptors.screenHeight = Math.round(height);
    descriptors.screenDensity = PixelRatio.get();
  } catch {
    // Screen metrics are optional.
  }

  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    // Meta holds locales in the underscore form, e.g. `en_IN`.
    descriptors.locale = meaningful(resolved.locale)?.replace('-', '_');
    descriptors.timezone = meaningful(resolved.timeZone);
  } catch {
    // Hermes without full Intl. Locale and timezone stay unset.
  }

  return descriptors;
}

/**
 * Report once per auth session. Passing `null` (sign-out) clears the guard so
 * the next user registers their own identifiers rather than inheriting the
 * previous session's "already reported".
 */
export async function reportDeviceAttributionForSession(
  authToken: string | null,
): Promise<void> {
  if (!authToken) {
    deviceAttributionReporter.reset();
    return;
  }
  // Prod only — dev and uat share the production Meta app, and a test install
  // registered against a real user would be attributed as a real conversion.
  if (getAppEnv() !== 'prod') return;
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;

  await deviceAttributionReporter.report(authToken, {
    platform: Platform.OS,
    appVersion: getAppVersion(),
    ...getDeviceDescriptors(),
  });
}
