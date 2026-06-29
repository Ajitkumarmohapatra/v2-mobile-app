import { Platform } from 'react-native';
import { getAppVersion } from '@/config/env';

/**
 * Headers attached to every API request. Identifies the client build so the
 * backend can apply version gating and platform-specific behaviour.
 */
export function buildRuntimeHeaders(): Record<string, string> {
  return {
    'x-app-platform': Platform.OS,
    'x-app-version': getAppVersion(),
    'x-client': 'blinkmoney-mobile',
  };
}
