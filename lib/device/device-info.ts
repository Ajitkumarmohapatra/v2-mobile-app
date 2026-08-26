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
    build_version:
      Constants.expoConfig?.ios?.buildNumber ??
      String(Constants.expoConfig?.android?.versionCode ?? ''),
    device_model: Device.modelName ?? 'unknown',
    device_brand: Device.brand ?? 'unknown',
    manufacturer: Device.manufacturer ?? 'unknown',
    os_name: Device.osName ?? Platform.OS,
    os_version: Device.osVersion ?? String(Platform.Version ?? ''),
    is_physical_device: Device.isDevice,
  };

  return cachedDeviceContext;
}
