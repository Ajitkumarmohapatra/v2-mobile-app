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
      // Suppress the auto "App Launched" event; "App Installed" still fires
      // natively on first launch (an allowed system event).
      disableAppLaunchedEvent: true,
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

  const extraPlugins = [cleverTapPlugin(APP_ENV), googleSignInPlugin()].filter(
    (plugin): plugin is [string, Record<string, unknown>] => plugin !== null,
  );
  const plugins = extraPlugins.length
    ? [...(base.plugins ?? []), ...extraPlugins]
    : base.plugins;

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
    },
    extra: {
      ...base.extra,
      appEnv: APP_ENV,
      // Build-time secret overrides → SecretsService (empty in local builds).
      secrets: buildSecretsExtra(),
    },
  };
};
