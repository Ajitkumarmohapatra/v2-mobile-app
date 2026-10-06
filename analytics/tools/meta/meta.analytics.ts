import type {
  AnalyticsParams,
  AnalyticsProvider,
  CleanParams,
} from '@/analytics/types';
import { getAppEnv } from '@/config/env';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import {
  getTrackingConsent,
  type TrackingConsentState,
} from '@/lib/attribution/tracking-consent';
import { Platform } from 'react-native';
import { toMetaAnalyticsPayload } from './meta.mapper';

/**
 * Meta (Facebook) SDK — app events, install attribution and advanced matching.
 *
 * WHAT THIS SENDS
 *
 *  - The SDK's own automatic app events (`fb_mobile_activate_app`, the install
 *    signal Meta attributes app-install campaigns on) via
 *    `setAutoLogAppEventsEnabled(true)`.
 *  - Every non-conversion app event the analytics facade fans out, mapped
 *    through `meta.mapper.ts`.
 *  - The user id, for advanced matching (`setUserID`).
 *  - The anonymous install ID, read back by device attribution
 *    (`getMetaAnonymousId()` → `POST /users/device` → `metaAnonId`).
 *
 * WHAT THIS MUST NOT SEND
 *
 * Backend domain events (`analytics/domain-events.ts`). The backend already
 * reports those to the same Meta app id server-side, so a client copy
 * double-counts every conversion. The exclusion is enforced in
 * `analytics/analytics.ts`, which never routes a domain-event wire name to this
 * provider — not here, so that a deliberate `logMetaAnalyticsEvent` call from
 * elsewhere still works.
 *
 * CONSENT ORDER MATTERS
 *
 * Native auto-init is off (`isAutoInitEnabled: false` in `app.config.ts`), so
 * nothing starts before JS. `initMetaAnalytics` then waits for the ATT answer
 * and only afterwards keys the SDK, narrows advertiser-ID collection to what
 * the user allowed, and starts it. Apple requires the decision before any
 * tracking data is collected; letting the manifest start the SDK would collect
 * the advertising ID once at launch, before the prompt is answered.
 *
 * Loaded through `require` rather than a static import on purpose: an OTA update
 * can land on a binary built before `react-native-fbsdk-next` was added, and a
 * top-level import of a missing native module takes the whole bundle down at
 * start-up. Every entry point here degrades to a no-op instead.
 */

/**
 * Master switch for outbound Meta events. Nothing reads this from config on
 * purpose — the remote kill switch is `CONFIG_KEYS.metaAppEventsEnabled` below,
 * which is checked once at init; this constant is the code-level statement that
 * the event path exists at all.
 */
const META_EVENTS_ENABLED = true;

type MetaAnalyticsParams = Record<string, string | number>;

type FacebookSettings = {
  initializeSDK: () => void;
  setAppID: (appId: string) => void;
  setAutoLogAppEventsEnabled: (enabled: boolean) => void;
  setAdvertiserIDCollectionEnabled: (enabled: boolean) => void;
  setAdvertiserTrackingEnabled?: (enabled: boolean) => Promise<boolean>;
  setClientToken: (clientToken: string) => void;
};

type FacebookAppEventsLogger = {
  clearUserID?: () => void;
  getAnonymousID: () => Promise<string | null>;
  logEvent: (
    name: string,
    valueOrParams?: number | MetaAnalyticsParams,
    params?: MetaAnalyticsParams,
  ) => void;
  setUserID: (userId: string) => void;
};

type PendingEvent = { name: string; params: AnalyticsParams };

declare const require: (moduleName: string) => unknown;

/**
 * Events logged before the SDK finished initialising are queued, not dropped —
 * the first screens of a fresh install are exactly the ones attribution cares
 * about, and on iOS init waits for the ATT prompt to be answered. Bounded so a
 * permanently-disabled SDK cannot grow the queue forever.
 */
const MAX_PENDING_EVENTS = 50;

let facebookSettings: FacebookSettings | null | undefined;
let facebookAppEventsLogger: FacebookAppEventsLogger | null | undefined;
let didWarnUnavailable = false;
let initPromise: Promise<void> | null = null;
let isReady = false;
let isDisabled = false;
let currentUserId: string | null = null;
let isTrackingAllowed = false;
const pendingEvents: PendingEvent[] = [];

function warnUnavailable(message: string, error?: unknown): void {
  if (!__DEV__ || didWarnUnavailable) return;
  didWarnUnavailable = true;
  console.warn('[meta-analytics]', message, error);
}

function getFacebookSettings(): FacebookSettings | null {
  if (Platform.OS === 'web') return null;
  if (facebookSettings !== undefined) return facebookSettings;

  try {
    const settingsModule =
      require('react-native-fbsdk-next/lib/commonjs/FBSettings') as {
        default?: FacebookSettings;
      };
    const Settings = settingsModule.default;
    if (!Settings) throw new Error('Facebook SDK settings module is missing');
    facebookSettings = Settings;
  } catch (error) {
    facebookSettings = null;
    warnUnavailable(
      'Facebook SDK settings native module is unavailable',
      error,
    );
  }

  return facebookSettings;
}

function getFacebookAppEventsLogger(): FacebookAppEventsLogger | null {
  if (Platform.OS === 'web') return null;
  if (facebookAppEventsLogger !== undefined) return facebookAppEventsLogger;

  try {
    const appEventsLoggerModule =
      require('react-native-fbsdk-next/lib/commonjs/FBAppEventsLogger') as {
        default?: FacebookAppEventsLogger;
      };
    const AppEventsLogger = appEventsLoggerModule.default;
    if (!AppEventsLogger) {
      throw new Error('Facebook SDK app events module is missing');
    }
    facebookAppEventsLogger = AppEventsLogger;
  } catch (error) {
    facebookAppEventsLogger = null;
    warnUnavailable(
      'Facebook SDK app events native module is unavailable',
      error,
    );
  }

  return facebookAppEventsLogger;
}

function toMetaParams(params: AnalyticsParams): MetaAnalyticsParams {
  return Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      typeof value === 'boolean' ? String(value) : value,
    ]),
  ) as MetaAnalyticsParams;
}

function dropPendingEvents(): void {
  pendingEvents.length = 0;
}

function flushPendingEvents(): void {
  const queued = pendingEvents.splice(0, pendingEvents.length);
  for (const event of queued) logMetaAnalyticsEvent(event.name, event.params);
}

function enqueueEvent(name: string, params: AnalyticsParams): void {
  if (pendingEvents.length >= MAX_PENDING_EVENTS) pendingEvents.shift();
  pendingEvents.push({ name, params });
}

function logMetaAnalyticsEventNow(
  AppEventsLogger: FacebookAppEventsLogger,
  name: string,
  params: AnalyticsParams,
): void {
  const metaPayload = toMetaAnalyticsPayload(name, params);
  const metaParams = toMetaParams(metaPayload.params);
  const valueToSum = metaPayload.params.value;

  try {
    if (typeof valueToSum === 'number' && Number.isFinite(valueToSum)) {
      AppEventsLogger.logEvent(metaPayload.name, valueToSum, metaParams);
    } else {
      AppEventsLogger.logEvent(metaPayload.name, metaParams);
    }
  } catch (error) {
    warnUnavailable(`Failed to log Meta event "${metaPayload.name}"`, error);
  }
}

function setMetaAnalyticsUserIdNow(
  AppEventsLogger: FacebookAppEventsLogger,
  userId: string | null,
): void {
  try {
    if (userId && isTrackingAllowed) AppEventsLogger.setUserID(userId);
    else AppEventsLogger.clearUserID?.();
  } catch (error) {
    warnUnavailable('Failed to set Meta user ID', error);
  }
}

function warnTrackingConsentFailure(error: unknown): void {
  warnUnavailable('Failed to apply tracking consent to the Meta SDK', error);
}

function applyTrackingConsent(
  Settings: FacebookSettings,
  consent: TrackingConsentState,
): void {
  isTrackingAllowed = consent.isTrackingAllowed;
  try {
    Settings.setAdvertiserIDCollectionEnabled(isTrackingAllowed);
    void Settings.setAdvertiserTrackingEnabled?.(isTrackingAllowed).catch(
      warnTrackingConsentFailure,
    );
  } catch (error) {
    warnTrackingConsentFailure(error);
  }
}

export function applyMetaTrackingConsent(consent: TrackingConsentState): void {
  if (!isReady) return;
  const Settings = getFacebookSettings();
  if (!Settings) return;
  applyTrackingConsent(Settings, consent);

  const AppEventsLogger = getFacebookAppEventsLogger();
  if (!AppEventsLogger) return;
  setMetaAnalyticsUserIdNow(AppEventsLogger, currentUserId);
}

export async function initMetaAnalytics(): Promise<void> {
  if (initPromise) return initPromise;

  initPromise = (async () => {
    // Non-prod builds never key the SDK: there is one Meta app, and events from
    // a dev build would pollute the campaign data the prod app is optimised on.
    if (getAppEnv() !== 'prod') {
      isDisabled = true;
      dropPendingEvents();
      return;
    }

    const appId = SecretsService.get('metaAppId').trim();
    const clientToken = SecretsService.get('metaClientToken').trim();
    const eventsEnabled = ConfigService.getBool(
      CONFIG_KEYS.metaAppEventsEnabled,
      true,
    );

    if (!eventsEnabled || !appId || !clientToken) {
      isDisabled = true;
      dropPendingEvents();
      if (__DEV__ && eventsEnabled) {
        console.warn(
          '[meta-analytics] disabled because metaAppId or metaClientToken is missing',
        );
      }
      return;
    }

    const Settings = getFacebookSettings();
    if (!Settings) {
      isDisabled = true;
      dropPendingEvents();
      return;
    }

    // Apple requires the ATT decision before any tracking data is collected, so
    // hold the SDK back until the prompt has been answered. Events logged in the
    // meantime queue above and flush below, so nothing is lost to the wait.
    const consent = await getTrackingConsent();

    try {
      Settings.setAppID(appId);
      Settings.setClientToken(clientToken);
      // Both MUST precede initializeSDK. `setAutoLogAppEventsEnabled` is what
      // turns on the SDK's own install/activate events — the signal Meta
      // attributes app-install campaigns on — and the SDK reads the advertiser
      // ID once at start-up, so narrowing it to what the user allowed after
      // `initializeSDK()` would be too late.
      Settings.setAutoLogAppEventsEnabled(true);
      applyTrackingConsent(Settings, consent);
      Settings.initializeSDK();

      const AppEventsLogger = getFacebookAppEventsLogger();
      if (!AppEventsLogger) {
        isDisabled = true;
        dropPendingEvents();
        return;
      }

      isReady = true;
      setMetaAnalyticsUserIdNow(AppEventsLogger, currentUserId);
      flushPendingEvents();
    } catch (error) {
      isDisabled = true;
      dropPendingEvents();
      warnUnavailable('Facebook SDK initialization failed', error);
    }
  })();

  return initPromise;
}

/**
 * Meta's anonymous install ID, or `undefined` when Meta cannot answer.
 *
 * The distinction matters to the device reporter: `undefined` means "no SDK /
 * not initialised", which is a reason to send nothing at all, while `null` is
 * an answered-but-absent ID.
 */
export async function getMetaAnonymousId(): Promise<string | null | undefined> {
  await initMetaAnalytics();
  if (!isReady) return undefined;

  const AppEventsLogger = getFacebookAppEventsLogger();
  if (!AppEventsLogger) return undefined;
  return AppEventsLogger.getAnonymousID();
}

export function logMetaAnalyticsEvent(
  name: string,
  params: AnalyticsParams,
): void {
  if (!META_EVENTS_ENABLED) return;
  if (isDisabled) return;
  if (getAppEnv() !== 'prod') {
    isDisabled = true;
    dropPendingEvents();
    return;
  }

  if (isReady) {
    const AppEventsLogger = getFacebookAppEventsLogger();
    if (AppEventsLogger)
      logMetaAnalyticsEventNow(AppEventsLogger, name, params);
    return;
  }

  enqueueEvent(name, params);
  void initMetaAnalytics();
}

/**
 * Advanced matching. Attaching the user id lets Meta join a conversion to the
 * person who clicked the ad, so it is gated on the same readiness as events
 * and re-applied by `initMetaAnalytics` once the SDK comes up.
 */
export function setMetaAnalyticsUserId(userId: string | null): void {
  currentUserId = userId;
  if (!META_EVENTS_ENABLED) return;
  if (getAppEnv() !== 'prod') return;
  if (isDisabled) return;
  if (!isReady) {
    // Signed in before the ATT prompt was answered — `initMetaAnalytics`
    // applies `currentUserId` the moment the SDK is ready.
    void initMetaAnalytics();
    return;
  }
  const AppEventsLogger = getFacebookAppEventsLogger();
  if (!AppEventsLogger) return;
  setMetaAnalyticsUserIdNow(AppEventsLogger, userId);
}

export const metaProvider: AnalyticsProvider = {
  name: 'meta',
  // Deliberately not awaited. On iOS `initMetaAnalytics` blocks on the ATT
  // prompt, and `initAnalytics()` sits in the bootstrap chain ahead of the
  // splash-screen hide — awaiting it here would hold the app behind a system
  // dialog. Events queue until the SDK is ready.
  init: () => {
    void initMetaAnalytics();
  },
  track: (event, params) => logMetaAnalyticsEvent(event, params),
  // Meta has no screen-view primitive; a screen is just another app event.
  screen: (name, params: CleanParams) =>
    logMetaAnalyticsEvent('screen_view', { ...params, screen_name: name }),
  identify: (userId) => setMetaAnalyticsUserId(userId),
  reset: () => setMetaAnalyticsUserId(null),
};
