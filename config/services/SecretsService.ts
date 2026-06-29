import type { AppEnv, FirebaseWebConfig } from '@/config/env';
import { getAppEnv } from '@/config/env';
import Constants from 'expo-constants';

/**
 * SecretsService — client-scoped, build-time "secrets".
 *
 * On a mobile client there is no secure runtime vault: the device can't hold
 * cloud-vault IAM creds, and true server secrets (DB URIs, private keys, lender
 * creds) must never leave the backend. So the only secure channel is build-time
 * injection via EAS Environment Variables, surfaced through
 * `Constants.expoConfig.extra` — NOT `process.env` at runtime.
 *
 * Values here are client-needed and either public (RSA *public* key, Firebase
 * web config, SSL pin hashes, publishable PostHog key) or native-SDK build creds
 * (CleverTap). They are required at/near boot, before Firebase Remote Config is
 * available, which is why they live here rather than in ConfigService.
 *
 * `load()` is async-shaped to match the bootstrap contract and leave a seam for
 * a future backend `/app-secrets` endpoint, but resolves synchronously from
 * build-injected values merged over hardcoded per-env defaults — it never
 * throws and never hits the network.
 */

export interface AppSecrets {
  apiUrl: string;
  /** RSA SPKI public key (PEM body, base64) for hybrid payload encryption. */
  payloadEncKey: string;
  /** Host -> base64 SHA-256 public-key pins for SSL pinning. */
  sslPins: Record<string, string[]>;
  /** Firebase JS SDK config for the web target (native uses google-services). */
  firebaseWeb: FirebaseWebConfig | null;
  /** Publishable PostHog project key (client construct-time default). */
  posthogProjectKey: string;
  posthogUrl: string;
  /** CleverTap native SDK creds (build-time). */
  clevertapAccountId: string;
  clevertapToken: string;
  clevertapRegion: string;
}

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

const DEFAULTS: Record<AppEnv, AppSecrets> = {
  dev: {
    apiUrl: 'http://localhost:8080',
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
  },
  uat: {
    apiUrl: 'https://uat.blinkmoney.in',
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
  },
  prod: {
    apiUrl: 'https://prod.blinkmoney.in',
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {
      'prod.blinkmoney.in': [
        'a47x04E5TnHGyBHBdCcC5DhxppZjEUTHrmTPJMFD90w=',
        '6xObU6Jh788rOQFnxO7HaBCwOAooTsWxY4pKUn7brpM=',
      ],
    },
    firebaseWeb: FIREBASE_WEB_PROD,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '4WZ-Z78-Z77Z',
    clevertapToken: '',
    clevertapRegion: '',
  },
};

let cache: Readonly<AppSecrets> | null = null;

/** Build-injected overrides from `app.config.ts` (EAS env → extra.secrets). */
function injectedOverrides(): Partial<AppSecrets> {
  const raw = Constants.expoConfig?.extra?.secrets;
  return (raw && typeof raw === 'object' ? raw : {}) as Partial<AppSecrets>;
}

function resolve(): Readonly<AppSecrets> {
  const base = DEFAULTS[getAppEnv()];
  const overrides = injectedOverrides();
  // Only override keys that are actually present (and non-empty for strings).
  const merged: AppSecrets = { ...base };
  for (const [key, value] of Object.entries(overrides) as [
    keyof AppSecrets,
    AppSecrets[keyof AppSecrets],
  ][]) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    (merged as unknown as Record<string, unknown>)[key] = value;
  }
  return Object.freeze(merged);
}

export const SecretsService = {
  /** Resolve + cache secrets. Call once during bootstrap. Idempotent. */
  async load(): Promise<void> {
    if (!cache) cache = resolve();
  },

  /** Read a secret. Resolves lazily if `load()` hasn't run yet. */
  get<K extends keyof AppSecrets>(key: K): AppSecrets[K] {
    if (!cache) cache = resolve();
    return cache[key];
  },

  /** Whole frozen snapshot (lazy). */
  all(): Readonly<AppSecrets> {
    if (!cache) cache = resolve();
    return cache;
  },
};
