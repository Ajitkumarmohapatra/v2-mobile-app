import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { Platform } from 'react-native';

export type AppEnv = 'dev' | 'uat' | 'prod';

/** Firebase JS SDK config shape for the web target. */
export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  measurementId?: string;
  vapidKey?: string;
}

const VALID_ENVS: readonly AppEnv[] = ['dev', 'uat', 'prod'];

function asAppEnv(raw: string | undefined | null): AppEnv | null {
  const trimmed = raw?.trim();
  return (VALID_ENVS as readonly string[]).includes(trimmed ?? '')
    ? (trimmed as AppEnv)
    : null;
}

/**
 * The build's channel, as burned into the binary by `eas build --profile`.
 *
 * This is the only environment signal an OTA update cannot rewrite, and that is
 * why it wins over the manifest. `Constants.expoConfig` is served by the update
 * manifest, so `extra.appEnv` is whatever `APP_ENV` happened to be on the
 * machine that ran `eas update` — and `app.config.ts` defaults it to `'dev'`
 * when the variable is missing. One `eas update --channel prod` published
 * outside `npm run update:prod` was enough to tell every installed prod app it
 * was a dev build: `SecretsService` would hand it `apiUrl:
 * http://localhost:8080`, a host release builds block outright, and the session
 * would be unusable — which is what "every OTA logs users out" looks like from
 * the outside.
 *
 * Ignored under `__DEV__`. An EAS development client still reports its build
 * channel (the dev-launcher surfaces the native `expo-channel-name` header)
 * even while Metro is serving the bundle — and that bundle's `extra.appEnv` was
 * evaluated on the developer's own machine, so it is the trustworthy one. A dev
 * client built on the `dev` profile but started with `APP_ENV=prod` must talk to
 * prod, not to a localhost that is not running.
 */
const nativeChannel: AppEnv | null = __DEV__ ? null : asAppEnv(Updates.channel);
const manifestAppEnv: AppEnv | null = asAppEnv(
  Constants.expoConfig?.extra?.appEnv as string | undefined,
);

const APP_ENV: AppEnv =
  nativeChannel ?? manifestAppEnv ?? asAppEnv(process.env.APP_ENV) ?? 'dev';

/**
 * True when the update manifest claims a different environment than the binary
 * was built for — i.e. an update published without the matching `APP_ENV`.
 *
 * The channel still decides `APP_ENV`, so the app keeps talking to the right
 * backend either way. What this additionally gates is `extra.secrets`: values
 * baked by a mismatched publish describe the wrong environment and must not
 * override the per-env defaults compiled into the bundle.
 */
export const isManifestEnvUntrusted: boolean = Boolean(
  nativeChannel && manifestAppEnv && nativeChannel !== manifestAppEnv,
);

if (isManifestEnvUntrusted) {
  console.warn(
    `[env] Update manifest appEnv (${manifestAppEnv}) disagrees with the build channel (${nativeChannel}). ` +
      'Using the channel; ignoring manifest-injected secrets. ' +
      'Publish with `npm run update:<channel>` so APP_ENV is set.',
  );
}

export function getAppEnv(): AppEnv {
  return APP_ENV;
}

export function getAppVersion(): string {
  return Constants.expoConfig?.version ?? '0.0.0';
}

export const isWeb = Platform.OS === 'web';
export const isNative = !isWeb;
