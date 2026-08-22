import type {
  AnalyticsParams,
  AnalyticsProvider,
  CleanParams,
} from '@/analytics/types';
import { getAppEnv } from '@/config/env';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';
import { SecretsService } from '@/config/services/SecretsService';
import { Platform } from 'react-native';
import { toMetaAnalyticsPayload } from './meta.mapper';

/**
 * Meta (Facebook) SDK — configured, keyed, and deliberately silent.
 *
 * This app sends **zero events to Meta**. The SDK is still initialised because
 * it is the only source of the anonymous install ID the backend matches on
 * (`getMetaAnonymousId()` → `POST /users/device` → `metaAnonId`), but every
 * event path out of this module is disabled.
 *
 * The boundary is enforced in four independent places, because any one of them
 * alone can be undone by an unrelated change:
 *
 *  1. `app.config.ts` — `autoLogAppEventsEnabled: false`, `isAutoInitEnabled:
 *     false`. This is the only layer that runs before JS: the SDK's
 *     FacebookInitProvider ContentProvider would otherwise start it and log
 *     install/activate with no application code at all.
 *  2. `initMetaAnalytics()` below — re-asserts both flags as `false` at
 *     runtime. Required: this function previously set them back to `true`,
 *     silently overriding whatever the manifest declared.
 *  3. `analytics/analytics.ts` — `metaProvider` is not in `providers`.
 *  4. `META_EVENTS_ENABLED` below — makes the log functions unconditional
 *     no-ops, so re-registering the provider by accident still sends nothing.
 *
 * To turn Meta back on deliberately: flip `META_EVENTS_ENABLED`, flip the two
 * flags in step 2 and in `app.config.ts`, add `metaProvider` back to
 * `providers`, and rebuild (steps 1 and 2 are native and do not ship over OTA).
 * Read `analytics/tools/meta/meta.mapper.ts` before doing so — the backend
 * already sends the same domain events to the same Meta app id, so re-enabling
 * without removing the server-side copy double-counts every conversion.
 *
 * Loaded through `require` rather than a static import on purpose: an OTA update
 * can land on a binary built before `react-native-fbsdk-next` was added, and a
 * top-level import of a missing native module takes the whole bundle down at
 * start-up. Every entry point here degrades to a no-op instead.
 */

/**
 * Master switch for outbound Meta events. `false` means this module will not
 * call `AppEventsLogger.logEvent` or `setUserID` under any circumstances.
 * Nothing reads this from config on purpose — an ads pipeline should not be
 * able to switch itself on from a remote flag.
 */
const META_EVENTS_ENABLED = false;

type MetaAnalyticsParams = Record<string, string | number>;

type FacebookSettings = {
  initializeSDK: () => void;
  setAppID: (appId: string) => void;
  setAutoLogAppEventsEnabled: (enabled: boolean) => void;
  setAdvertiserIDCollectionEnabled: (enabled: boolean) => void;
  setClientToken: (clientToken: string) => void;
};

type FacebookAppEventsLogger = {
  clearUserID?: () => void;
  getAnonymousID: () => Promise<string | null>;
  logEvent: (name: string, params?: MetaAnalyticsParams) => void;
  setUserID: (userId: string) => void;
};

type PendingEvent = { name: string; params: AnalyticsParams };

declare const require: (moduleName: string) => unknown;

/**
 * Events logged before the SDK finished initialising are queued, not dropped —
 * the first screens of a fresh install are exactly the ones attribution cares
 * about. Bounded so a permanently-disabled SDK cannot grow the queue forever.
 */
const MAX_PENDING_EVENTS = 50;

let facebookSettings: FacebookSettings | null | undefined;
let facebookAppEventsLogger: FacebookAppEventsLogger | null | undefined;
let didWarnUnavailable = false;
let initPromise: Promise<void> | null = null;
let isReady = false;
let isDisabled = false;
let currentUserId: string | null = null;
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

  try {
    AppEventsLogger.logEvent(
      metaPayload.name,
      toMetaParams(metaPayload.params),
    );
  } catch (error) {
    warnUnavailable(`Failed to log Meta event "${metaPayload.name}"`, error);
  }
}

function setMetaAnalyticsUserIdNow(
  AppEventsLogger: FacebookAppEventsLogger,
  userId: string | null,
): void {
  try {
    if (userId) AppEventsLogger.setUserID(userId);
    else AppEventsLogger.clearUserID?.();
  } catch (error) {
    warnUnavailable('Failed to set Meta user ID', error);
  }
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

    try {
      Settings.setAppID(appId);
      Settings.setClientToken(clientToken);
      Settings.initializeSDK();
      // Both MUST stay false — see the boundary note at the top of this file.
      // `setAutoLogAppEventsEnabled` is what stops the SDK logging
      // install/activate on its own; it is asserted here as well as in the
      // manifest because this call runs *after* native init and would override
      // it. `setAdvertiserIDCollectionEnabled` matches what `app.config.ts`
      // already declares: the advertising ID is collected through our own
      // consented path (`modules/ad-services` + ATT), never by the SDK reading
      // it at launch before the user has been asked.
      Settings.setAutoLogAppEventsEnabled(false);
      Settings.setAdvertiserIDCollectionEnabled(false);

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

/**
 * No-op while `META_EVENTS_ENABLED` is false. Kept as a real function rather
 * than deleted so re-enabling Meta is a one-constant change and the queueing /
 * init behaviour below is still here to be reviewed when that happens.
 */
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
 * No-op while events are disabled. Attaching a user id to the Meta SDK is
 * itself a signal to Meta, so it is gated on the same switch rather than left
 * running "harmlessly" alongside a silenced event pipe.
 */
export function setMetaAnalyticsUserId(userId: string | null): void {
  currentUserId = userId;
  if (!META_EVENTS_ENABLED) return;
  if (getAppEnv() !== 'prod') return;
  if (isDisabled || !isReady) return;
  const AppEventsLogger = getFacebookAppEventsLogger();
  if (!AppEventsLogger) return;
  setMetaAnalyticsUserIdNow(AppEventsLogger, userId);
}

/**
 * Exported for the day Meta is switched back on, and for the test that asserts
 * it receives nothing. It is deliberately NOT registered in
 * `analytics/analytics.ts` — see the boundary note at the top of this file.
 */
export const metaProvider: AnalyticsProvider = {
  name: 'meta',
  init: initMetaAnalytics,
  track: (event, params) => logMetaAnalyticsEvent(event, params),
  // Meta has no screen-view primitive; a screen is just another app event.
  screen: (name, params: CleanParams) =>
    logMetaAnalyticsEvent('screen_view', { ...params, screen_name: name }),
  identify: (userId) => setMetaAnalyticsUserId(userId),
  reset: () => setMetaAnalyticsUserId(null),
};
