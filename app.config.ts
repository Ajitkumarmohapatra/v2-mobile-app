import type { ConfigContext, ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * Dynamic Expo config.
 *
 * Reads the static base from `app.json` and layers in environment-specific
 * native Firebase credential paths based on `APP_ENV` (dev | uat | prod).
 *
 * Credential files live in `credentials/firebase/` and are NOT committed with
 * real values — see `credentials/firebase/README.md`.
 */

type AppEnv = 'dev' | 'uat' | 'prod';

const APP_ENV = (process.env.APP_ENV as AppEnv) || 'dev';

const GOOGLE_SERVICES: Record<AppEnv, string> = {
  dev: './credentials/firebase/google-services.dev.json',
  uat: './credentials/firebase/google-services.uat.json',
  prod: './credentials/firebase/google-services.prod.json',
};

const GOOGLE_SERVICE_PLIST: Record<AppEnv, string> = {
  dev: './credentials/firebase/GoogleService-Info.dev.plist',
  uat: './credentials/firebase/GoogleService-Info.uat.plist',
  prod: './credentials/firebase/GoogleService-Info.prod.plist',
};

/** Only set the credential path when the file is actually present (real
 * configs are git-ignored), so config resolution stays clean on machines
 * without them — e.g. web builds. */
function fileIfExists(relPath: string): string | undefined {
  return existsSync(resolve(__dirname, relPath)) ? relPath : undefined;
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const base = config as ExpoConfig;

  return {
    ...base,
    android: {
      ...base.android,
      googleServicesFile: fileIfExists(GOOGLE_SERVICES[APP_ENV]),
    },
    ios: {
      ...base.ios,
      googleServicesFile: fileIfExists(GOOGLE_SERVICE_PLIST[APP_ENV]),
    },
    extra: {
      ...base.extra,
      appEnv: APP_ENV,
    },
  };
};
