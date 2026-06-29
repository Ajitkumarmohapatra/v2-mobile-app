import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Typed runtime configuration.
 *
 * Source of truth is `APP_ENV` (injected per EAS profile and via app.config.ts
 * `extra.appEnv`). Keep all environment-dependent values here so the rest of the
 * app never reads `process.env` directly.
 */

export type AppEnv = 'dev' | 'uat' | 'prod';

export interface RuntimeConfig {
  appEnv: AppEnv;
  apiBaseUrl: string;
  /** Allow screenshots / screen recording (disabled in prod by default). */
  allowScreenCapture: boolean;
  /** Block app start on a rooted / jailbroken device. */
  enforceJailbreakBlock: boolean;
  /** Host -> base64 SHA-256 public-key pins for SSL pinning. */
  sslPins: Record<string, string[]>;
  posthog: {
    apiKey: string;
    host: string;
  };
}

const APP_ENV: AppEnv =
  (Constants.expoConfig?.extra?.appEnv as AppEnv) ||
  (process.env.APP_ENV as AppEnv) ||
  'dev';

const BY_ENV: Record<AppEnv, RuntimeConfig> = {
  dev: {
    appEnv: 'dev',
    apiBaseUrl: 'https://dev-api.blinkmoney.in',
    allowScreenCapture: true,
    enforceJailbreakBlock: false,
    sslPins: {},
    posthog: {
      apiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    },
  },
  uat: {
    appEnv: 'uat',
    apiBaseUrl: 'https://uat-api.blinkmoney.in',
    allowScreenCapture: false,
    enforceJailbreakBlock: false,
    sslPins: {},
    posthog: {
      apiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    },
  },
  prod: {
    appEnv: 'prod',
    apiBaseUrl: 'https://api.blinkmoney.in',
    allowScreenCapture: false,
    enforceJailbreakBlock: true,
    // Fill with real pins before shipping. Empty map disables pinning.
    sslPins: {},
    posthog: {
      apiKey: process.env.EXPO_PUBLIC_POSTHOG_KEY ?? '',
      host: process.env.EXPO_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com',
    },
  },
};

export function getRuntimeConfig(): RuntimeConfig {
  return BY_ENV[APP_ENV];
}

export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

export const isWeb = Platform.OS === 'web';
export const isNative = !isWeb;
