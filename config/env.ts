import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Environment identity only.
 *
 * The single environment-defining input is `APP_ENV` (dev | uat | prod), set per
 * EAS profile and surfaced via `app.config.ts` `extra.appEnv`. Everything else
 * moved out:
 *  - build-time client secrets → `config/services/SecretsService.ts`
 *  - dynamic operational config / flags → `config/services/ConfigService.ts`
 *
 * Do NOT read business values from `process.env` here — only the environment id.
 */

export type AppEnv = 'dev' | 'uat' | 'prod';

/** Firebase JS SDK config shape for the web target. */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  vapidKey?: string;
}

const VALID_ENVS: readonly AppEnv[] = ['dev', 'uat', 'prod'];

function coerceAppEnv(raw: string | undefined): AppEnv {
  const trimmed = raw?.trim();
  return (VALID_ENVS as readonly string[]).includes(trimmed ?? '')
    ? (trimmed as AppEnv)
    : 'dev';
}

const APP_ENV: AppEnv = coerceAppEnv(
  (Constants.expoConfig?.extra?.appEnv as string | undefined) ??
    process.env.APP_ENV,
);

export function getAppEnv(): AppEnv {
  return APP_ENV;
}

export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

export const isWeb = Platform.OS === 'web';
export const isNative = !isWeb;
