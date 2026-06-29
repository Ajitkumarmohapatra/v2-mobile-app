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

const APP_ENV = (process.env.APP_ENV as AppEnv) || 'dev';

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

  return {
    ...base,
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
    },
  };
};
