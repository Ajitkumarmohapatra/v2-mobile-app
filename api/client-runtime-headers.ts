import { getAppEnv } from '@/config/env';
import { getLocationHeaders } from '@/lib/device/location-context';
import { getDeviceIpAddress } from '@/lib/device/network';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

const UNKNOWN = 'unknown';

function norm(value: string | number | null | undefined): string {
  const s = value == null ? '' : String(value).trim();
  return s || UNKNOWN;
}

export function getApiClientHeaders(): Record<string, string> {
  const deviceIp = getDeviceIpAddress();
  return {
    ...(deviceIp ? { 'device-ip': deviceIp } : {}),
    platform: norm(Platform.OS),
    version: norm(Constants.expoConfig?.version),
    'build-number': norm(Constants.nativeBuildVersion),
    'os-version': norm(Platform.Version),
    'device-name': norm(Constants.deviceName),
    'app-env': norm(getAppEnv()),
    client: 'blinkmoney-mobile',
    ...getLocationHeaders(),
  };
}
