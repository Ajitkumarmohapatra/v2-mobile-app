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
  metaAppId: string;
  metaClientToken: string;
}

const RSA_SPKI_BASE64 =
  'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAmiq8HdOmqasK5Br4HDY2Yg+ae9nEuBaaX/LCnqY8DloTrvbIUeTePzDvqPpEzvLyI83mHplPpuYotcsTpQ+uWgXylPjfqKVRlMrEYbsXqBarX2PqE7w2+vaJ6cEc4+S9H+koeNLaUK43eIDNKFT0GYMszdvsJp5Fv6o77TNLo56KmfnhfLPb+LVJuv0Rr0IK0EDXtdMkWtjjN/KN3DSdEguxOooDqIQ513juidsdDV3Dwtr/zJSP7fYZ3mkvNJih75Joyn3+XAyx6L/q97rjIynZYV0N2LEkQYihT7FanWjeZjnwX9MS/ox1JeyO2nI36wyBqhPMrXhg7qqsqD3tsQIDAQAB';

/**
 * API hosts, and which host each channel talks to.
 *
 * **Repoint a channel here, not in `DEFAULTS`.** The Google web client is
 * derived from the same value (see `googleWebClientIdForApiUrl`), so changing
 * it in one place keeps the audience and the backend in step — editing
 * `DEFAULTS.uat.apiUrl` alone would leave the build asking for a client the new
 * backend does not accept.
 */
const API_URL_LOCAL = 'http://localhost:8080'; //android studio emulator ? 'http://10.0.2.2:8080' : 'http://localhost:8080'
const API_URL_UAT = 'https://uat.blinkmoney.in';
const API_URL_PROD = 'https://prod.blinkmoney.in';

const API_URL_BY_ENV: Record<AppEnv, string> = {
  dev: API_URL_LOCAL,
  // The uat channel runs against the **production** backend on purpose: it is
  // a release-shaped build for internal testing, not a separate stack. That
  // also fixes its Google audience to the prod web client — core-server takes
  // one client per host — so the Android OAuth client for the uat package
  // `com.mridulmathur.blinkmoney` lives in blinkmoney-prod, not blinkmoney-uat.
  // Point this at API_URL_UAT and the audience follows automatically, but the
  // OAuth client has to move projects with it.
  uat: API_URL_PROD,
  prod: API_URL_PROD,
};

/**
 * Google OAuth clients, all in Cloud project `671790023144` (blinkmoney-prod).
 * Names below are the ones on the client in the Google Cloud console.
 *
 * Only the web and iOS clients are ever named in code — those are the audience
 * the ID token is minted for. The two **Android** clients are never referenced
 * anywhere and must not be: Play Services resolves them itself from the calling
 * app's package + signing SHA-1, inside the project that owns the web client
 * being requested. They are the invisible precondition for `requestIdToken`,
 * and a missing one surfaces only as DEVELOPER_ERROR (status 10):
 *
 *   Google Auth Android       -7cuvjm…   app.blinkmoney.in
 *   Google Auth UAT Android   -ujlik8…   com.mridulmathur.blinkmoney
 *
 * Both are registered against the single EAS release keystore
 * (SHA-1 40:69:4E:C0:76:7B:50:CD:57:DE:05:BC:71:D2:CB:8A:2D:B8:F7:E7). Verify
 * with `npm run android:signing -- --eas`.
 */

/** "Google Auth UAT Backend" — the audience uat.blinkmoney.in accepts. */
const GOOGLE_WEB_CLIENT_ID_UAT =
  '671790023144-801uhekbg45iavf1rcgtkppaqs3rjjhf.apps.googleusercontent.com';
/** "Google Auth Backend" — the audience prod.blinkmoney.in accepts. */
const GOOGLE_WEB_CLIENT_ID_PROD =
  '671790023144-05chih0utpfc6tbsdcsvnbmj9jpl1bnm.apps.googleusercontent.com';

const GOOGLE_WEB_CLIENT_ID_BY_API_URL: Record<string, string> = {
  [API_URL_LOCAL]: GOOGLE_WEB_CLIENT_ID_UAT,
  [API_URL_UAT]: GOOGLE_WEB_CLIENT_ID_UAT,
  [API_URL_PROD]: GOOGLE_WEB_CLIENT_ID_PROD,
};

export function googleWebClientIdForApiUrl(apiUrl: string): string | null {
  const url = apiUrl.trim();
  const known = Object.keys(GOOGLE_WEB_CLIENT_ID_BY_API_URL).find((host) =>
    url.startsWith(host),
  );
  return known ? GOOGLE_WEB_CLIENT_ID_BY_API_URL[known] : null;
}

/** "Google Auth IOS" — one client for every channel; bundle app.blinkmoney.in. */
const GOOGLE_IOS_CLIENT_ID =
  '671790023144-hbresjhkp37ha1h2jvgl3apb5a7do845.apps.googleusercontent.com';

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
    apiUrl: API_URL_BY_ENV.dev,
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_BY_API_URL[API_URL_BY_ENV.dev],
    googleIosClientId: GOOGLE_IOS_CLIENT_ID,
    metaAppId: '',
    metaClientToken: '',
  },
  uat: {
    apiUrl: API_URL_BY_ENV.uat,
    payloadEncKey: RSA_SPKI_BASE64,
    sslPins: {},
    firebaseWeb: null,
    posthogProjectKey: POSTHOG_KEY,
    posthogUrl: POSTHOG_URL,
    clevertapAccountId: '',
    clevertapToken: '',
    clevertapRegion: '',
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_BY_API_URL[API_URL_BY_ENV.uat],
    googleIosClientId: GOOGLE_IOS_CLIENT_ID,
    metaAppId: '',
    metaClientToken: '',
  },
  prod: {
    apiUrl: API_URL_BY_ENV.prod,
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
    googleWebClientId: GOOGLE_WEB_CLIENT_ID_BY_API_URL[API_URL_BY_ENV.prod],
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

  /**
   * True when the build explicitly supplied this value through EAS
   * (`extra.secrets`), rather than it coming from the baked per-env default.
   *
   * Lets a caller tell "the build was pinned to this" from "this is just what
   * the channel defaults to", so a derived default can be recomputed at
   * runtime without ever overriding a value someone set on the build.
   */
  isInjected(key: keyof AppSecrets): boolean {
    const value = injectedOverrides()[key];
    if (value === undefined || value === null) return false;
    return typeof value === 'string' ? value.trim() !== '' : true;
  },

  /** Whole frozen snapshot (lazy). */
  all(): Readonly<AppSecrets> {
    if (!cache) cache = resolve();
    return cache;
  },
};
