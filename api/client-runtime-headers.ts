import { getRuntimeConfig } from '@/config/env';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Headers attached to every API request. Identifies the client build so the
 * backend can apply version gating and platform-specific behaviour.
 */

const UNKNOWN = 'unknown';

function norm(value: string | number | null | undefined): string {
  const s = value == null ? '' : String(value).trim();
  return s || UNKNOWN;
}

export function getApiClientHeaders(): Record<string, string> {
  return {
    platform: norm(Platform.OS),
    version: norm(Constants.expoConfig?.version),
    'build-number': norm(Constants.nativeBuildVersion),
    'os-version': norm(Platform.Version),
    'device-name': norm(Constants.deviceName),
    'app-env': norm(getRuntimeConfig().appEnv),
    client: 'blinkmoney-mobile',
  };
}
