import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Typed runtime configuration.
 *
 * Source of truth is `APP_ENV` (injected per EAS profile and via app.config.ts
 * `extra.appEnv`). Keep all environment-dependent values here so the rest of the
 * app never reads `process.env` directly.
 *
 * Credentials below are the same as the previous app (public client keys: the
 * PostHog project key and the RSA SPKI payload-encryption *public* key are safe
 * to ship in the binary). Secrets (private keys, native Firebase configs) live
 * outside the JS bundle.
 */

export type AppEnv = 'dev' | 'uat' | 'prod';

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

export interface RuntimeConfig {
  appEnv: AppEnv;
  /** API base URL. */
  apiUrl: string;
  /** RSA SPKI public key (PEM body, base64) for hybrid payload encryption. */
  payloadEncKey: string;
  /** Allow screenshots / screen recording. */
  allowScreenCapture: boolean;
  /** Block app start on a rooted / jailbroken device. */
  enforceJailbreakBlock: boolean;
  /** Host -> base64 SHA-256 public-key pins for SSL pinning. */
  sslPins: Record<string, string[]>;
  posthogProjectKey: string;
  posthogUrl: string;
  posthogEnabled: boolean;
  /** Firebase JS SDK config for the web target (native uses google-services). */
  firebaseWeb: FirebaseWebConfig | null;
  /** CleverTap — identification + communication only (see analytics/tools/clevertap). */
  clevertapAccountId: string;
  clevertapToken: string;
  clevertapRegion: string;
  clevertapEnabled: boolean;
}

const APP_ENV: AppEnv =
  (Constants.expoConfig?.extra?.appEnv as AppEnv) ||
  (process.env.APP_ENV as AppEnv) ||
  'dev';

// Public RSA SPKI key (PEM body) — same as previous app; matches the web client.
const RSA_SPKI_BASE64 =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmiq8HdOmqasK5Br4HDY2Yg+ae9nEuBaaX/LCnqY8DloTrvbIUeTePzDvqPpEzvLyI83mHplPpuYotcsTpQ+uWgXylPjfqKVRlMrEYbsXqBarX2PqE7w2+vaJ6cEc4+S9H+koeNLaUK43eIDNKFT0GYMszdvsJp5Fv6o77TNLo56KmfnhfLPb+LVJuv0Rr0IK0EDXtdMkWtjjN/KN3DSdEguxOooDqIQ513juidsdDV3Dwtr/zJSP7fYZ3mkvNJih75Joyn3+XAyx6L/q97rjIynZYV0N2LEkQYihT7FanWjeZjnwX9MS/ox1JeyO2nI36wyBqhPMrXhg7qqsqD3tsQIDAQAB';

const POSTHOG_KEY = 'phc_xNGJr4PiciFo58gSzqUcx8ToGrNZprdidPgyUW4VK6Mp';
const POSTHOG_URL = 'https://us.i.posthog.com';

const FIREBASE_WEB_PROD: FirebaseWebConfig = {
  apiKey: 'AIzaSyDJw_Y7HixmGHVTdwExBH26QXYzMri-7rA',
  authDomain: 'blinkmoney-prod.firebaseapp.com',
  projectId: 'blinkmoney-prod',
  storageBucket: 'blinkmoney-prod.firebasestorage.app',
  messagingSenderId: '671790023144',
  appId: '1:671790023144:web:78ab9a862c089bc842a45d',
  measurementId: 'G-8EWF7HF255',
  vapidKey:
    'BHuOY9Cy41xgzlVN5Db8XvRP9sbu8mYHhbCYIvMKqCUgTcMcOly5qFXNiQShsmSs1ck4wNVaMIIkqlQYjAoB3xE',
};

const BY_ENV: Record<AppEnv, RuntimeConfig> = {
  dev: {
    appEnv: 'dev',
    apiUrl: 'http://localhost:8080',
    payloadEncKey: RSA_SPKI_BASE64,
    allowScreenCapture: true,
    enforceJailbreakBlock: false,
    sslPins: {},
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    posthogEnabled: true,
    firebaseWeb: null,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    clevertapEnabled: false,
  },
  uat: {
    appEnv: 'uat',
    apiUrl: 'https://uat.blinkmoney.in',
    payloadEncKey: RSA_SPKI_BASE64,
    allowScreenCapture: true,
    enforceJailbreakBlock: false,
    // Disabled in UAT historically; pins kept for reference.
    sslPins: {},
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    posthogEnabled: true,
    firebaseWeb: null,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    clevertapEnabled: false,
  },
  prod: {
    appEnv: 'prod',
    apiUrl: 'https://prod.blinkmoney.in',
    payloadEncKey: RSA_SPKI_BASE64,
    allowScreenCapture: true,
    enforceJailbreakBlock: false,
    sslPins: {
      'prod.blinkmoney.in': [
        'a47x04E5TnHGyBHBdCcC5DhxppZjEUTHrmTPJMFD90w=',
        '6xObU6Jh788rOQFnxO7HaBCwOAooTsWxY4pKUn7brpM=',
      ],
    },
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    posthogEnabled: true,
    firebaseWeb: FIREBASE_WEB_PROD,
    clevertapAccountId: '4WZ-Z78-Z77Z',
    clevertapToken: 'ba1-104',
    clevertapRegion: '',
    clevertapEnabled: true,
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
