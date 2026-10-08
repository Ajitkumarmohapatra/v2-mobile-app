import { getAppVersion } from '@/config/env';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

function capitalize(value: string): string {
  if (!value) return value;
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function getHardwareDeviceName(): string {
  const companyRaw =
    (Platform.OS === 'ios' ? Device.brand : Device.manufacturer) ||
    Device.manufacturer ||
    Device.brand ||
    '';
  const company = capitalize(companyRaw.trim());
  const model = (Device.modelName ?? '').trim();

  const name = [company, model].filter(Boolean).join(' ').trim();
  return name || 'Unknown Device';
}

export interface DeviceContext {
  platform: string;
  app_version: string;
  build_version: string;
  device_model: string;
  device_brand: string;
  manufacturer: string;
  os_name: string;
  os_version: string;
  is_physical_device: boolean;
}

let cachedDeviceContext: DeviceContext | null = null;

export interface NativeAppInfo {
  /** Installed binary version, e.g. "2.1.14". */
  version: string | null;
  /** Installed binary build, e.g. "230" (Android versionCode / iOS CFBundleVersion). */
  build: string | null;
}

let nativeAppInfo: NativeAppInfo | null = null;
let nativeAppInfoLoad: Promise<NativeAppInfo> | null = null;

/**
 * Reads version and build from the installed binary via expo-application.
 *
 * Why not `Constants.expoConfig`: EAS uses `appVersionSource: "remote"` with
 * auto-increment, so app.json still says build 110 while the real binary is
 * 230+. Only the native read is correct.
 *
 * Imported lazily so an OTA landing on a binary without the native module
 * falls back to config values instead of crashing at import time.
 */
export function loadNativeAppInfo(): Promise<NativeAppInfo> {
  if (nativeAppInfo) return Promise.resolve(nativeAppInfo);
  nativeAppInfoLoad ??= import('expo-application')
    .then((Application) => ({
      version: Application.nativeApplicationVersion ?? null,
      build: Application.nativeBuildVersion ?? null,
    }))
    .catch(() => ({ version: null, build: null }))
    .then((info) => {
      nativeAppInfo = info;
      // Drop the cached analytics context so the next event picks up the
      // native build instead of the config fallback.
      cachedDeviceContext = null;
      return info;
    });
  return nativeAppInfoLoad;
}

/**
 * Build number from app config, for the brief window before the native read
 * resolves (and on web). Reads the config for the platform actually running —
 * the old code took the iOS value first, so Android reported iOS's number.
 */
export function configBuildNumber(): string {
  if (Platform.OS === 'android') {
    return String(Constants.expoConfig?.android?.versionCode ?? '');
  }
  if (Platform.OS === 'ios') {
    return Constants.expoConfig?.ios?.buildNumber ?? '';
  }
  return '';
}

/** Installed build number: native when loaded, platform-correct config otherwise. */
export function getBuildNumber(): string {
  return nativeAppInfo?.build || configBuildNumber();
}

/** Installed app version: native when loaded, app config otherwise. */
export function getInstalledAppVersion(): string {
  return nativeAppInfo?.version || getAppVersion();
}

/**
 * Static device/app descriptors attached to every analytics event by the
 * facade. Computed once per process — device identity does not change at
 * runtime, and this runs on every event.
 *
 * Nothing here identifies a person: model, brand and OS are shared by millions
 * of handsets, which is what makes them safe to send to every destination
 * while still explaining a funnel that only breaks on one OS version.
 */
export function getDeviceContext(): DeviceContext {
  if (cachedDeviceContext) return cachedDeviceContext;

  cachedDeviceContext = {
    platform: Platform.OS,
    app_version: getAppVersion(),
    build_version: getBuildNumber(),
    device_model: Device.modelName ?? 'unknown',
    device_brand: Device.brand ?? 'unknown',
    manufacturer: Device.manufacturer ?? 'unknown',
    os_name: Device.osName ?? Platform.OS,
    os_version: Device.osVersion ?? String(Platform.Version ?? ''),
    is_physical_device: Device.isDevice,
  };

  return cachedDeviceContext;
}
