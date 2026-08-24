import { getAppEnv } from '@/config/env';
import { ensureFirebaseWebApp } from '@/config/firebase/web';
import { logWarn } from '@/lib/observability';
import { persistStorage } from '@/store/persistence';
import {
  activate,
  fetchAndActivate,
  getRemoteConfig,
  getValue,
  onConfigUpdate,
  setConfigSettings,
  setDefaults,
} from '@react-native-firebase/remote-config';
import { Platform } from 'react-native';

/**
 * ConfigService — dynamic, zero-rebuild operational config via Firebase Remote
 * Config (modular API).
 *
 * - Real-time: an `onConfigUpdate` listener activates + refreshes the in-memory
 *   cache mid-flight, so flags/URLs change without a rebuild or restart.
 * - Cached: getters read an in-memory cache; never hit the SDK per call.
 * - Fallback chain (never throws): cache → last-known-good (MMKV) → hardcoded
 *   per-env default. A failed fetch keeps serving the last good values.
 *
 * NEVER put secrets here (Rule 2) — only public/operational values.
 */

type ConfigValue = string | number | boolean;
type ConfigKind = 'bool' | 'string' | 'number';

export const CONFIG_KEYS = {
  allowScreenCapture: 'allow_screen_capture',
  enforceJailbreakBlock: 'enforce_jailbreak_block',
  posthogEnabled: 'posthog_enabled',
  clevertapEnabled: 'clevertap_enabled',
  metaAppEventsEnabled: 'meta_app_events_enabled',
  apiUrlOverride: 'api_url_override',
  minVersionRequired: 'min_version_required',
  forceUpdate: 'force_update',
  maintenanceMode: 'maintenance_mode',
  wealthPanVerificationDowntime: 'wealth_pan_verification_downtime',
  firebaseNotificationsEnabled: 'firebase_push_enabled',
  googleWebClientId: 'GOOGLE_WEB_CLIENT_ID',
  googleIosClientId: 'GOOGLE_IOS_CLIENT_ID',
} as const;

export type ConfigKey = (typeof CONFIG_KEYS)[keyof typeof CONFIG_KEYS];

const KIND: Record<ConfigKey, ConfigKind> = {
  [CONFIG_KEYS.allowScreenCapture]: 'bool',
  [CONFIG_KEYS.enforceJailbreakBlock]: 'bool',
  [CONFIG_KEYS.posthogEnabled]: 'bool',
  [CONFIG_KEYS.clevertapEnabled]: 'bool',
  [CONFIG_KEYS.metaAppEventsEnabled]: 'bool',
  [CONFIG_KEYS.apiUrlOverride]: 'string',
  [CONFIG_KEYS.minVersionRequired]: 'string',
  [CONFIG_KEYS.forceUpdate]: 'bool',
  [CONFIG_KEYS.maintenanceMode]: 'bool',
  [CONFIG_KEYS.wealthPanVerificationDowntime]: 'bool',
  [CONFIG_KEYS.firebaseNotificationsEnabled]: 'bool',
  [CONFIG_KEYS.googleWebClientId]: 'string',
  [CONFIG_KEYS.googleIosClientId]: 'string',
};

function defaultsForEnv(): Record<ConfigKey, ConfigValue> {
  const isProd = getAppEnv() === 'prod';
  return {
    [CONFIG_KEYS.allowScreenCapture]: true,
    [CONFIG_KEYS.enforceJailbreakBlock]: false,
    // Analytics only reports from prod. `analytics/posthog.ts` reads this at
    // module-construct time — before Remote Config has fetched — so a `true`
    // default is what actually ships to dev/uat, not whatever RC says later.
    [CONFIG_KEYS.posthogEnabled]: isProd,
    [CONFIG_KEYS.clevertapEnabled]: isProd,
    // Kill switch for the Meta SDK. Same posture as the others: prod-only, and
    // defaulted from the env rather than `true` so a cache miss in uat cannot
    // start attributing installs against the production Meta app.
    [CONFIG_KEYS.metaAppEventsEnabled]: isProd,
    [CONFIG_KEYS.apiUrlOverride]: '',
    [CONFIG_KEYS.minVersionRequired]: '1.7.0',
    [CONFIG_KEYS.forceUpdate]: false,
    [CONFIG_KEYS.maintenanceMode]: false,
    // Operational kill switch only. Explicit upstream/server responses still
    // open the downtime state when this default is false.
    [CONFIG_KEYS.wealthPanVerificationDowntime]: false,
    [CONFIG_KEYS.firebaseNotificationsEnabled]: true,
    [CONFIG_KEYS.googleWebClientId]: '',
    [CONFIG_KEYS.googleIosClientId]: '',
  };
}

const LKG_STORAGE_KEY = 'config:last-known-good';

let cache: Record<ConfigKey, ConfigValue> = defaultsForEnv();
let initPromise: Promise<void> | null = null;
let unsubscribeListener: (() => void) | null = null;
const subscribers = new Set<() => void>();

function notify(): void {
  subscribers.forEach((fn) => {
    try {
      fn();
    } catch {
      /* a subscriber must not break the others */
    }
  });
}

async function loadLastKnownGood(): Promise<void> {
  try {
    const raw = await Promise.resolve(persistStorage.getItem(LKG_STORAGE_KEY));
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Record<ConfigKey, ConfigValue>>;
    cache = { ...cache, ...parsed };
  } catch {
    /* ignore — defaults remain */
  }
}

function persistLastKnownGood(): void {
  try {
    void Promise.resolve(
      persistStorage.setItem(LKG_STORAGE_KEY, JSON.stringify(cache)),
    );
  } catch {
    /* best-effort */
  }
}

function refreshCacheFromRemote(): void {
  const rc = getRemoteConfig();
  const next = { ...cache };
  for (const key of Object.keys(KIND) as ConfigKey[]) {
    try {
      const v = getValue(rc, key);
      next[key] =
        KIND[key] === 'bool'
          ? v.asBoolean()
          : KIND[key] === 'number'
            ? v.asNumber()
            : v.asString();
    } catch {
      // keep previous cached value for this key
    }
  }
  cache = next;
  persistLastKnownGood();
}

export const ConfigService = {
  /**
   * Initialize Remote Config, do the first fetch, and start the real-time
   * listener. Requires Firebase to be initialized first. Idempotent.
   */
  init(): Promise<void> {
    if (initPromise) return initPromise;

    initPromise = (async () => {
      // Seed cache with the last good values before any network work.
      await loadLastKnownGood();

      if (Platform.OS === 'web' || !ensureFirebaseWebApp()) return;

      try {
        const rc = getRemoteConfig();
        await setConfigSettings(rc, {
          minimumFetchIntervalMillis: __DEV__ ? 0 : 60 * 60 * 1000,
          fetchTimeMillis: 10_000,
        });
        await setDefaults(rc, defaultsForEnv());
        await fetchAndActivate(rc);
        refreshCacheFromRemote();
        notify();

        // Real-time updates → activate + refresh + notify (zero-rebuild).
        unsubscribeListener = onConfigUpdate(rc, {
          next: () => {
            void (async () => {
              try {
                await activate(rc);
                refreshCacheFromRemote();
                notify();
              } catch (err) {
                if (__DEV__) logWarn('[config] live update failed', err);
              }
            })();
          },
          error: (err) => {
            if (__DEV__) logWarn('[config] listener error', err);
          },
          complete: () => undefined,
        });
      } catch (err) {
        // Fetch failed → keep serving cache (LKG/defaults). Never crash.
        if (__DEV__) logWarn('[config] init/fetch failed; using fallback', err);
      }
    })();

    return initPromise;
  },

  /** React to live config changes. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void {
    subscribers.add(listener);
    return () => subscribers.delete(listener);
  },

  getBool(key: ConfigKey, fallback = false): boolean {
    const v = cache[key];
    return typeof v === 'boolean' ? v : fallback;
  },

  getString(key: ConfigKey, fallback = ''): string {
    const v = cache[key];
    return typeof v === 'string' ? v : fallback;
  },

  getNumber(key: ConfigKey, fallback = 0): number {
    const v = cache[key];
    return typeof v === 'number' ? v : fallback;
  },

  /** Stop the real-time listener (tests / teardown). */
  stop(): void {
    unsubscribeListener?.();
    unsubscribeListener = null;
  },
};
