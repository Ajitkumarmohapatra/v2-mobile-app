import type { ConfigContext, ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Dynamic Expo config.
 *
 * Layers environment-specific native config onto the static base in `app.json`,
 * keyed by `APP_ENV` (dev | uat | prod):
 *  - Android package + google-services file per channel. dev/uat install as a
 *    separate app (`com.mridulmathur.blinkmoney`); prod is the store app
 *    (`app.blinkmoney.in`), matching each google-services `package_name`.
 *  - iOS uses the single prod GoogleService-Info plist (bundle stays
 *    `app.blinkmoney.in` across channels).
 *
 * Real credential files live in `credentials/firebase/` and are git-ignored —
 * see `credentials/firebase/README.md`. If a file is missing the path is still
 * set so the Firebase plugin fails with an explicit "file not found".
 */

type AppEnv = 'dev' | 'uat' | 'prod';

const RAW_APP_ENV = process.env.APP_ENV?.trim();
const APP_ENV: AppEnv = (['dev', 'uat', 'prod'] as string[]).includes(
  RAW_APP_ENV ?? '',
)
  ? (RAW_APP_ENV as AppEnv)
  : 'dev';

if (!RAW_APP_ENV) {
  console.warn(
    '[app.config] APP_ENV is not set; falling back to "dev". ' +
      'Use `npm run build:<platform>:<channel>` or `npm run update:<channel>`.',
  );
}

const ANDROID_PACKAGE: Record<AppEnv, string> = {
  dev: 'com.mridulmathur.blinkmoney',
  uat: 'com.mridulmathur.blinkmoney',
  prod: 'app.blinkmoney.in',
};

const GOOGLE_SERVICES: Record<AppEnv, string> = {
  dev: './credentials/firebase/google-services.dev.json',
  uat: './credentials/firebase/google-services.uat.json',
  prod: './credentials/firebase/google-services.prod.json',
};

// Only a prod iOS plist exists; all channels use it (bundle app.blinkmoney.in).
const IOS_PLIST = './credentials/firebase/GoogleService-Info.prod.plist';

// CleverTap native SDK is configured for prod only (same creds as before).
// Identification + communication + system events only — see analytics/tools/clevertap.
// Creds are EAS-overridable at build (Expo's secret config); fall back to the
// known prod values for local builds.
const CLEVERTAP_PLUGIN = '@clevertap/clevertap-expo-plugin';
const CLEVERTAP_ACCOUNT_ID = process.env.CLEVERTAP_ACCOUNT_ID || '4WZ-Z78-Z77Z';
const CLEVERTAP_ACCOUNT_TOKEN = process.env.CLEVERTAP_TOKEN || 'ba1-104';

/**
 * Secret-bucket overrides injected at BUILD time from EAS Environment Variables
 * (Node tooling context — reading process.env here is allowed; the app runtime
 * never does). Surfaced as `extra.secrets` and consumed by SecretsService.
 * Only defined values are included; everything else uses SecretsService's baked
 * per-env defaults. Keep these in sync with the AppSecrets scalar keys.
 */
function buildSecretsExtra(): Record<string, string> {
  const pick: Record<string, string | undefined> = {
    apiUrl: process.env.API_URL,
    payloadEncKey: process.env.PAYLOAD_ENC_KEY,
    posthogProjectKey: process.env.POSTHOG_KEY,
    posthogUrl: process.env.POSTHOG_URL,
    clevertapAccountId: process.env.CLEVERTAP_ACCOUNT_ID,
    clevertapToken: process.env.CLEVERTAP_TOKEN,
    clevertapRegion: process.env.CLEVERTAP_REGION,
    googleWebClientId: process.env.GOOGLE_WEB_CLIENT_ID,
    googleIosClientId: process.env.GOOGLE_IOS_CLIENT_ID,
    metaAppId: process.env.META_APP_ID,
    metaClientToken: process.env.META_CLIENT_TOKEN,
  };
  return Object.fromEntries(
    Object.entries(pick).filter(([, v]) => v && v.trim() !== ''),
  ) as Record<string, string>;
}

function cleverTapPlugin(
  appEnv: AppEnv,
): [string, Record<string, unknown>] | null {
  if (appEnv !== 'prod') return null;
  return [
    CLEVERTAP_PLUGIN,
    {
      accountId: CLEVERTAP_ACCOUNT_ID,
      accountToken: CLEVERTAP_ACCOUNT_TOKEN,
      // App Launched drives session recency in CleverTap — "last seen"
      // filters, session-based segments and every campaign that triggers on
      // it. v1 had it enabled; v2 had turned it off, which silently emptied
      // those audiences.
      disableAppLaunchedEvent: false,
      logLevel: 0,
      encryptionLevel: 1,
      encryptionInTransit: true,
      customIdentifiers: 'Identity,Phone',
      android: {
        features: {
          enablePush: true,
          enablePushTemplates: false,
          enableInApp: true,
          enableInbox: false,
          enableMediaForInAppsInbox: false,
          enableInstallReferrer: true,
          enableHmsPush: false,
          enableGoogleAdId: false,
          enablePlayReview: false,
        },
        notificationIcon: './assets/images/adaptive-icon.png',
        defaultNotificationChannelId: 'blinkmoney_updates',
        registerActivityLifecycleCallbacks: true,
      },
      ios: {
        mode: 'production',
        notifications: {
          enableRichMedia: false,
          enablePushImpression: false,
          enablePushTemplate: false,
          enablePushInForeground: false,
        },
      },
    },
  ];
}

/**
 * Meta (Facebook) native SDK — ad attribution and app events, prod only.
 *
 * Both values are publishable client identifiers that end up in `strings.xml`
 * and `Info.plist` of any shipped build; they are env-overridable so EAS can
 * point a build at a different Meta app without a code change. Keep them in
 * sync with `SecretsService`, which the runtime reads.
 */
const FACEBOOK_SDK_PLUGIN = 'react-native-fbsdk-next';
const META_APP_ID = process.env.META_APP_ID || '974431495457252';
const META_CLIENT_TOKEN =
  process.env.META_CLIENT_TOKEN || '1b208fab5a68ed00bee96fdf6b7a6c99';

/**
 * iOS App Tracking Transparency.
 *
 * The prompt is ours to trigger, not the SDK's — `iosUserTrackingPermission:
 * false` below stops fbsdk asking on its own, so the app can ask once, at a
 * point where the reason is on screen. See `lib/attribution/device-attribution`.
 */
const TRACKING_TRANSPARENCY_PLUGIN = 'expo-tracking-transparency';
const IOS_TRACKING_USAGE_DESCRIPTION =
  "Allow BlinkMoney to use your device's advertising identifier to measure ad " +
  'conversions and improve advertising relevance.';

function facebookSdkPlugin(
  appEnv: AppEnv,
): [string, Record<string, unknown>] | null {
  if (appEnv !== 'prod') return null;
  if (!META_APP_ID || !META_CLIENT_TOKEN) {
    console.warn(
      '[app.config] Meta app ID or client token missing — Meta install ' +
        'attribution and app events will be unavailable in this build.',
    );
    return null;
  }

  return [
    FACEBOOK_SDK_PLUGIN,
    {
      appID: META_APP_ID,
      clientToken: META_CLIENT_TOKEN,
      displayName: 'BlinkMoney',
      scheme: `fb${META_APP_ID}`,
      // The advertiser ID is collected through our own consented path
      // (`modules/ad-services` + ATT), not by the SDK reading it at launch.
      advertiserIDCollectionEnabled: false,
      // Meta is configured but MUST NOT emit events — see
      // `analytics/tools/meta/meta.analytics.ts` (META_EVENTS_ENABLED).
      //
      // These two flags are the *native* half of that boundary and the only
      // half that matters before JS runs: `isAutoInitEnabled` controls the
      // FacebookInitProvider ContentProvider, which starts the SDK ahead of the
      // bundle, and `autoLogAppEventsEnabled` makes it log install/activate
      // with no application code at all. Leaving either true means Meta
      // receives events regardless of what the analytics facade does.
      //
      // The SDK itself stays linked and keyed so `getMetaAnonymousId()` can
      // still answer for device attribution, and so turning Meta back on later
      // is a flag flip rather than a rebuild of the integration.
      autoLogAppEventsEnabled: false,
      isAutoInitEnabled: false,
      iosUserTrackingPermission: false,
    },
  ];
}

function trackingTransparencyPlugin(): [string, Record<string, unknown>] {
  return [
    TRACKING_TRANSPARENCY_PLUGIN,
    { userTrackingPermission: IOS_TRACKING_USAGE_DESCRIPTION },
  ];
}

/**
 * iOS privacy manifest.
 *
 * App Review rejects a build (ITMS-91064) whose `PrivacyInfo.xcprivacy` says
 * `NSPrivacyTracking: false` while the binary links an SDK that tracks and the
 * app presents an ATT prompt. Both are true here: the Meta SDK is linked and
 * `ensureTrackingConsent` asks for ATT, so the manifest has to declare the
 * tracking, name the domain the tracking traffic goes to, and list the
 * identifier that leaves the device.
 *
 * `ep1.facebook.com` is the only tracking domain — CleverTap, PostHog and
 * Firebase all receive first-party analytics, which is not "tracking" in
 * Apple's sense, and listing them here would have iOS block those requests
 * whenever ATT is denied.
 */
const IOS_META_TRACKING_DOMAIN = 'ep1.facebook.com';

const IOS_PRIVACY_MANIFESTS = {
  NSPrivacyTracking: true,
  NSPrivacyTrackingDomains: [IOS_META_TRACKING_DOMAIN],
  NSPrivacyCollectedDataTypes: [
    {
      NSPrivacyCollectedDataType: 'NSPrivacyCollectedDataTypeDeviceID',
      NSPrivacyCollectedDataTypeLinked: true,
      NSPrivacyCollectedDataTypeTracking: true,
      NSPrivacyCollectedDataTypePurposes: [
        'NSPrivacyCollectedDataTypePurposeDeveloperAdvertising',
        'NSPrivacyCollectedDataTypePurposeAnalytics',
      ],
    },
  ],
};

/**
 * App Store identity for `expo-in-app-updates`, which reads both keys off the
 * main bundle and looks the app up on iTunes to decide whether a newer version
 * exists. Without them the iOS half of `useAppUpdateGate` is a no-op. The app
 * is India-only, so the default US lookup would not find it.
 */
const IOS_APP_STORE_ID = '6784565367';
const IOS_APP_STORE_COUNTRY = 'in';

/**
 * Cleartext HTTP, per channel.
 *
 * `app.json` sets `usesCleartextTraffic: false`, which is correct for prod and
 * wrong everywhere else. It lands on the *main* manifest, so every release-type
 * build — everything EAS produces, `uat` included — blocks plain `http://`
 * outright, while `expo run:android` keeps working because React Native's
 * debug manifest re-enables cleartext for Metro. That split is exactly why a
 * uat EAS build cannot reach an `http://localhost:8080` backend that a debug
 * build talks to happily: same code, same package, different manifest.
 *
 * dev and uat legitimately point at localhost or an http staging host, so they
 * permit cleartext. prod stays locked, and `npm run env:check` asserts it.
 */
const BUILD_PROPERTIES_PLUGIN = 'expo-build-properties';

type PluginEntry = NonNullable<ExpoConfig['plugins']>[number];

function withCleartextTraffic(
  plugins: ExpoConfig['plugins'],
  appEnv: AppEnv,
): ExpoConfig['plugins'] {
  const allowCleartext = appEnv !== 'prod';
  if (!allowCleartext) return plugins;

  let patched = false;
  const next = (plugins ?? []).map((plugin): PluginEntry => {
    if (!Array.isArray(plugin) || plugin[0] !== BUILD_PROPERTIES_PLUGIN) {
      return plugin;
    }
    const props = (plugin[1] ?? {}) as Record<string, unknown>;
    const android = (props.android ?? {}) as Record<string, unknown>;
    patched = true;
    return [
      BUILD_PROPERTIES_PLUGIN,
      { ...props, android: { ...android, usesCleartextTraffic: true } },
    ];
  });

  if (!patched) {
    // Nothing to patch means the baseline moved; say so rather than shipping a
    // build whose network policy is not what this function claims it is.
    console.warn(
      `[app.config] No ${BUILD_PROPERTIES_PLUGIN} entry to relax for ` +
        `APP_ENV=${appEnv}; http:// requests will be blocked in release builds.`,
    );
  }
  return next;
}

const GOOGLE_SIGNIN_PLUGIN = '@react-native-google-signin/google-signin';

const GOOGLE_IOS_CLIENT_ID =
  process.env.GOOGLE_IOS_CLIENT_ID?.trim() ||
  '671790023144-hbresjhkp37ha1h2jvgl3apb5a7do845.apps.googleusercontent.com';

function googleSignInPlugin(): [string, Record<string, unknown>] | null {
  const iosClientId = GOOGLE_IOS_CLIENT_ID;
  if (!iosClientId) {
    console.warn(
      '[app.config] No iOS Google client ID — "Continue with Google" will be ' +
        'unavailable on iOS in this build. Email OTP is unaffected.',
    );
    return null;
  }

  const suffix = '.apps.googleusercontent.com';
  if (!iosClientId.endsWith(suffix)) {
    throw new Error(
      `[app.config] GOOGLE_IOS_CLIENT_ID must end with "${suffix}"`,
    );
  }
  const iosUrlScheme = `com.googleusercontent.apps.${iosClientId.slice(
    0,
    -suffix.length,
  )}`;
  return [GOOGLE_SIGNIN_PLUGIN, { iosUrlScheme }];
}

function warnIfMissing(relPath: string): string {
  if (!existsSync(resolve(__dirname, relPath))) {
    console.warn(
      `[app.config] Missing Firebase credential: ${relPath}. ` +
        'Add it (see credentials/firebase/README.md) before a native build.',
    );
  }
  return relPath;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;

  const extraPlugins = [
    cleverTapPlugin(APP_ENV),
    googleSignInPlugin(),
    facebookSdkPlugin(APP_ENV),
    trackingTransparencyPlugin(),
  ].filter(
    (plugin): plugin is [string, Record<string, unknown>] => plugin !== null,
  );
  const plugins = withCleartextTraffic(
    extraPlugins.length
      ? [...(base.plugins ?? []), ...extraPlugins]
      : base.plugins,
    APP_ENV,
  );

  return {
    ...base,
    plugins,
    android: {
      ...base.android,
      package: ANDROID_PACKAGE[APP_ENV],
      googleServicesFile: warnIfMissing(GOOGLE_SERVICES[APP_ENV]),
    },
    ios: {
      ...base.ios,
      googleServicesFile: warnIfMissing(IOS_PLIST),
      privacyManifests: IOS_PRIVACY_MANIFESTS,
      infoPlist: {
        ...base.ios?.infoPlist,
        // Certificate Transparency is enforced on the pinned production host
        // only; dev and uat talk to localhost and staging certs that have no
        // CT logs, and iOS would refuse those connections outright.
        NSRequiresCertificateTransparency: APP_ENV === 'prod',
        ...(APP_ENV === 'prod'
          ? {
              AppStoreID: IOS_APP_STORE_ID,
              AppStoreCountry: IOS_APP_STORE_COUNTRY,
            }
          : {}),
      },
    },
    extra: {
      ...base.extra,
      appEnv: APP_ENV,
      // Build-time secret overrides → SecretsService (empty in local builds).
      secrets: buildSecretsExtra(),
    },
  };
};
