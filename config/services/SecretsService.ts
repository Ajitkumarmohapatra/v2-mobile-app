import type { AppEnv, FirebaseWebConfig } from '@/config/env';
import { getAppEnv } from '@/config/env';
import Constants from 'expo-constants';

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
  googleWebClientId: string;
  googleIosClientId: string;
  /**
   * Meta (Facebook) native SDK credentials, used for ad attribution and app
   * events. Both are publishable client identifiers — they ship inside the
   * binary's `strings.xml` / `Info.plist` regardless — and are kept here so the
   * runtime and `app.config.ts` read the same values.
   */
  metaAppId: string;
  metaClientToken: string;
}

const RSA_SPKI_BASE64 =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmiq8HdOmqasK5Br4HDY2Yg+ae9nEuBaaX/LCnqY8DloTrvbIUeTePzDvqPpEzvLyI83mHplPpuYotcsTpQ+uWgXylPjfqKVRlMrEYbsXqBarX2PqE7w2+vaJ6cEc4+S9H+koeNLaUK43eIDNKFT0GYMszdvsJp5Fv6o77TNLo56KmfnhfLPb+LVJuv0Rr0IK0EDXtdMkWtjjN/KN3DSdEguxOooDqIQ513juidsdDV3Dwtr/zJSP7fYZ3mkvNJih75Joyn3+XAyx6L/q97rjIynZYV0N2LEkQYihT7FanWjeZjnwX9MS/ox1JeyO2nI36wyBqhPMrXhg7qqsqD3tsQIDAQAB';

/**
 * Google email-verification OAuth client IDs. Public identifiers, not secrets.
 *
 * All clients live in the one `blinkmoney-prod` Cloud project: Android only
 * issues an ID token when the app's OAuth client and the requested
 * serverClientId belong to the same project. Separate *credentials* per
 * environment is what isolates uat from prod, not separate projects.
 *
 * Android client IDs are deliberately absent — Play Services matches the app by
 * package + signing SHA-1, so they are never named here nor validated by the
 * backend (they surface only as `azp`).
 *
 * dev and uat share one web client, mirroring their shared Android package
 * `com.mridulmathur.blinkmoney`. Each backend environment allowlists only its
 * own web client, so a uat-issued token is not accepted by prod.
 */
const GOOGLE_WEB_CLIENT_ID_UAT =
  '671790023144-801uhekbg45iavf1rcgtkppaqs3rjjhf.apps.googleusercontent.com';
const GOOGLE_WEB_CLIENT_ID_PROD =
  '671790023144-05chih0utpfc6tbsdcsvnbmj9jpl1bnm.apps.googleusercontent.com';

/**
 * One iOS client across every channel — there is no separate UAT iOS app yet.
 * Both backends therefore accept this audience; the BlinkMoney JWT is what
 * actually scopes a request to an environment. Split it here and in both
 * backends' `GOOGLE_AUTH_IOS_CLIENT_ID` if a UAT iOS app ever exists.
 */
const GOOGLE_IOS_CLIENT_ID =
  '671790023144-hbresjhkp37ha1h2jvgl3apb5a7do845.apps.googleusercontent.com';

/**
 * Meta app credentials for the production app. Prod-only on purpose: the Meta
 * SDK is not initialised in dev/uat, so a non-prod build has nothing to key.
 */
const META_APP_ID_PROD = '974431495457252';
const META_CLIENT_TOKEN_PROD = '1b208fab5a68ed00bee96fdf6b7a6c99';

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
    apiUrl: 'http://localhost:8080', //android studio emulator ? 'http://10.0.2.2:8080' : 'http://localhost:8080'
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_UAT,
    googleIosClientId: GOOGLE_IOS_CLIENT_ID,
    metaAppId: '',
    metaClientToken: '',
  },
  uat: {
    apiUrl: 'https://prod.blinkmoney.in',
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_PROD,
    googleIosClientId: GOOGLE_IOS_CLIENT_ID,
    metaAppId: '',
    metaClientToken: '',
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
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_PROD,
    googleIosClientId: GOOGLE_IOS_CLIENT_ID,
    metaAppId: META_APP_ID_PROD,
    metaClientToken: META_CLIENT_TOKEN_PROD,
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
