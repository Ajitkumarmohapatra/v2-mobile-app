import { getMetaAnonymousId } from '@/analytics/tools/meta/meta.analytics';
import { registerDeviceApi } from '@/api/services/users.service';
import { getAppEnv } from '@/config/env';
import {
  getDeviceContext,
  getInstalledAppVersion,
  loadNativeAppInfo,
} from '@/lib/device/device-info';
import { logError } from '@/lib/observability';
import { getAndroidAdvertisingId } from '@/modules/ad-services';
import { useAuthStore } from '@/store/auth';
import NetInfo from '@react-native-community/netinfo';
import * as Device from 'expo-device';
import { Dimensions, PixelRatio, Platform } from 'react-native';
import {
  createDeviceAttributionReporter,
  type DeviceAttributionContext,
} from './device-attribution-core';
import { getTrackingConsent } from './tracking-consent';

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

  const consent = await getTrackingConsent();
  if (!consent.isTrackingAllowed) return undefined;

  // Imported lazily so an OTA running on an older binary without this native
  // module still reports the Meta anonymous ID instead of crashing.
  const TrackingTransparency = await import('expo-tracking-transparency');
  return TrackingTransparency.getAdvertisingId();
}

const deviceAttributionReporter = createDeviceAttributionReporter({
  getConsent: getTrackingConsent,
  getAnonymousId: getMetaAnonymousId,
  getAdvertisingId: getConsentedAdvertisingId,
  getActiveAuthToken: () => useAuthStore.getState().token,
  registerDevice: registerDeviceApi,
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
 * Handset and network descriptors accepted by the device registration API.
 * The backend also uses the model, OS and screen fields for Meta's `extinfo`.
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
async function getDeviceDescriptors(): Promise<DeviceDescriptors> {
  const descriptors: DeviceDescriptors = {};

  try {
    const device = getDeviceContext();
    descriptors.buildVersion = meaningful(device.build_version);
    descriptors.osName = meaningful(device.os_name);
    descriptors.osVersion = meaningful(device.os_version);
    descriptors.deviceModel = meaningful(device.device_model);
    descriptors.brand = meaningful(device.device_brand);
    descriptors.manufacturer = meaningful(device.manufacturer);
    descriptors.isPhysicalDevice = device.is_physical_device;
  } catch (error) {
    logError('device attribution context unavailable', error);
  }

  try {
    const deviceTypeNames: Partial<Record<Device.DeviceType, string>> = {
      [Device.DeviceType.PHONE]: 'phone',
      [Device.DeviceType.TABLET]: 'tablet',
      [Device.DeviceType.DESKTOP]: 'desktop',
      [Device.DeviceType.TV]: 'tv',
    };
    if (Device.deviceType != null) {
      descriptors.deviceType = deviceTypeNames[Device.deviceType];
    }
  } catch (error) {
    logError('device attribution device type unavailable', error);
  }

  try {
    const network = await NetInfo.fetch();
    descriptors.networkType = meaningful(network.type);
    if (network.type === 'cellular') {
      descriptors.carrier = meaningful(network.details?.carrier ?? undefined);
    }
  } catch (error) {
    logError('device attribution network unavailable', error);
  }

  try {
    const { width, height } = Dimensions.get('window');
    descriptors.screenWidth = Math.round(width);
    descriptors.screenHeight = Math.round(height);
    descriptors.screenDensity = PixelRatio.get();
  } catch (error) {
    logError('device attribution screen metrics unavailable', error);
  }

  try {
    const resolved = Intl.DateTimeFormat().resolvedOptions();
    descriptors.locale = meaningful(resolved.locale)?.replace('-', '_');
    descriptors.timezone = meaningful(resolved.timeZone);
  } catch (error) {
    logError('device attribution locale unavailable', error);
  }

  return descriptors;
}

export async function reportDeviceAttributionForSession(
  authToken: string | null,
): Promise<void> {
  if (!authToken) return;
  if (getAppEnv() !== 'prod') return;
  const platform = Platform.OS;
  if (platform !== 'ios' && platform !== 'android') return;

  // Wait for the installed binary metadata instead of racing the support
  // device sync and reporting the build number from app config.
  await loadNativeAppInfo();

  await deviceAttributionReporter.report(authToken, {
    platform,
    appVersion: getInstalledAppVersion(),
    ...(await getDeviceDescriptors()),
  });
}
