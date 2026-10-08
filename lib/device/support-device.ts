import type {
  SupportDevicePayload,
  SupportDevicePlatform,
} from '@/api/types/user.types';
import { getAppVersion } from '@/config/env';
import NetInfo from '@react-native-community/netinfo';
import * as Device from 'expo-device';
import * as Updates from 'expo-updates';
import { Dimensions, PixelRatio, Platform } from 'react-native';
import { configBuildNumber, loadNativeAppInfo } from './device-info';
import { getInstallId } from './install-id';

const DEVICE_TYPE_NAMES: Record<number, string> = {
  [Device.DeviceType.PHONE]: 'phone',
  [Device.DeviceType.TABLET]: 'tablet',
  [Device.DeviceType.DESKTOP]: 'desktop',
  [Device.DeviceType.TV]: 'tv',
};

/** Trimmed, length-capped string, or undefined for empty / "unknown". */
function text(value: unknown, maxLength = 64): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (trimmed === '' || trimmed.toLowerCase() === 'unknown') return undefined;
  return trimmed.slice(0, maxLength);
}

function positiveInt(value: number): number | undefined {
  return Number.isFinite(value) && value > 0 ? Math.round(value) : undefined;
}

function toPlatform(os: string): SupportDevicePlatform | null {
  return os === 'ios' || os === 'android' || os === 'web' ? os : null;
}

/** Each read is isolated: one failing native call costs one field, not the sync. */
function attempt<T>(read: () => T): T | undefined {
  try {
    return read();
  } catch {
    return undefined;
  }
}

async function readNetwork(): Promise<{
  networkType?: string;
  carrier?: string;
}> {
  try {
    const state = await NetInfo.fetch();
    const networkType = text(state.type, 32);
    // Carrier is best effort: Android only, and only while on cellular. No
    // permission is requested for it; null stays omitted. No SSID/BSSID.
    const carrier =
      state.type === 'cellular' ? text(state.details?.carrier) : undefined;
    return {
      ...(networkType ? { networkType } : {}),
      ...(carrier ? { carrier } : {}),
    };
  } catch {
    return {};
  }
}

function readLocaleAndTimezone(): { locale?: string; timezone?: string } {
  const resolved = attempt(() => Intl.DateTimeFormat().resolvedOptions());
  const locale = text(resolved?.locale, 35);
  const timezone = text(resolved?.timeZone);
  return {
    ...(locale ? { locale } : {}),
    ...(timezone ? { timezone } : {}),
  };
}

function readScreen(): Pick<
  SupportDevicePayload,
  'screenWidth' | 'screenHeight' | 'screenScale'
> {
  // `screen`, not `window`: the physical display, unaffected by split-screen
  // or the keyboard. Units are points (iOS) / dp (Android) / CSS px (web).
  const screen = attempt(() => Dimensions.get('screen'));
  const scale = attempt(() => PixelRatio.get());
  const screenWidth = screen ? positiveInt(screen.width) : undefined;
  const screenHeight = screen ? positiveInt(screen.height) : undefined;
  const screenScale =
    scale && Number.isFinite(scale) && scale > 0 && scale <= 10
      ? Math.round(scale * 100) / 100
      : undefined;
  return {
    ...(screenWidth ? { screenWidth } : {}),
    ...(screenHeight ? { screenHeight } : {}),
    ...(screenScale ? { screenScale } : {}),
  };
}

function readOtaUpdate(): Pick<
  SupportDevicePayload,
  'runtimeVersion' | 'updateId' | 'updateChannel'
> {
  const runtimeVersion = text(attempt(() => Updates.runtimeVersion));
  const updateId = text(attempt(() => Updates.updateId));
  const updateChannel = text(attempt(() => Updates.channel));
  return {
    ...(runtimeVersion ? { runtimeVersion } : {}),
    ...(updateId ? { updateId } : {}),
    ...(updateChannel ? { updateChannel } : {}),
  };
}

function readWeb(): Pick<SupportDevicePayload, 'userAgent'> {
  if (Platform.OS !== 'web') return {};
  const userAgent = text(
    attempt(() => globalThis.navigator?.userAgent),
    512,
  );
  return userAgent ? { userAgent } : {};
}

/**
 * Snapshot of this installation for the support profile, or null when it
 * cannot be identified (unsupported platform, no install ID).
 *
 * Collects only descriptors shared by many handsets plus a random install ID.
 * Never IMEI, serial, MAC, Android ID, IDFA/GAID, SSID or location.
 */
export async function buildSupportDevicePayload(): Promise<SupportDevicePayload | null> {
  const platform = toPlatform(Platform.OS);
  if (!platform) return null;
  const installId = getInstallId();
  if (!installId) return null;

  const [nativeApp, network] = await Promise.all([
    loadNativeAppInfo(),
    readNetwork(),
  ]);

  const deviceType = attempt(() => Device.deviceType);
  const appVersion = text(nativeApp.version ?? getAppVersion(), 32);
  const buildNumber = text(nativeApp.build ?? configBuildNumber(), 32);
  const deviceBrand = text(attempt(() => Device.brand));
  const deviceManufacturer = text(attempt(() => Device.manufacturer));
  const deviceModel = text(
    attempt(() => Device.modelName),
    128,
  );
  const deviceTypeName =
    deviceType == null ? undefined : DEVICE_TYPE_NAMES[deviceType];
  const isPhysicalDevice = attempt(() => Device.isDevice);
  const osName = text(attempt(() => Device.osName));
  const osVersion = text(
    attempt(() => Device.osVersion ?? String(Platform.Version ?? '')),
  );

  return {
    installId,
    platform,
    ...(deviceBrand ? { deviceBrand } : {}),
    ...(deviceManufacturer ? { deviceManufacturer } : {}),
    ...(deviceModel ? { deviceModel } : {}),
    ...(deviceTypeName ? { deviceType: deviceTypeName } : {}),
    ...(typeof isPhysicalDevice === 'boolean' ? { isPhysicalDevice } : {}),
    ...(osName ? { osName } : {}),
    ...(osVersion ? { osVersion } : {}),
    ...(appVersion ? { appVersion } : {}),
    ...(buildNumber ? { buildNumber } : {}),
    ...readOtaUpdate(),
    ...readScreen(),
    ...network,
    ...readLocaleAndTimezone(),
    ...readWeb(),
  };
}
