import remoteConfig from '@react-native-firebase/remote-config';
import { isWeb } from '@/config/env';

/**
 * Firebase Remote Config wrapper.
 *
 * Declare every flag's default here. Typed getters read the activated value and
 * fall back to the default. Keep keys in sync with the Remote Config console.
 */

export const REMOTE_CONFIG_DEFAULTS = {
  min_supported_app_version: '1.7.0',
  force_update: false,
  maintenance_mode: false,
} as const;

export type RemoteConfigKey = keyof typeof REMOTE_CONFIG_DEFAULTS;

export function getBool(key: RemoteConfigKey): boolean {
  if (isWeb) return Boolean(REMOTE_CONFIG_DEFAULTS[key]);
  return remoteConfig().getValue(key).asBoolean();
}

export function getString(key: RemoteConfigKey): string {
  if (isWeb) return String(REMOTE_CONFIG_DEFAULTS[key]);
  return remoteConfig().getValue(key).asString();
}

export async function refreshRemoteConfig(): Promise<void> {
  if (isWeb) return;
  await remoteConfig().fetchAndActivate();
}
