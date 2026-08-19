import { getAppEnv } from '@/config/env';
import {
  CONFIG_KEYS,
  ConfigService,
  type ConfigKey,
} from '@/config/services/ConfigService';
import {
  googleWebClientIdForApiUrl,
  SecretsService,
} from '@/config/services/SecretsService';
import {
  GoogleSignin,
  statusCodes,
  type NativeModuleError,
} from '@react-native-google-signin/google-signin';
import { Platform } from 'react-native';

/**
 * Google account picker, used **only** to obtain a short-lived ID token that
 * core-server can verify as proof of an email address.
 *
 * Explicitly not an authentication mechanism:
 *  - no session, token or user is derived from Google on the client
 *  - `offlineAccess` stays off, so no serverAuthCode / refresh token exists
 *  - the Google session is signed out the moment the ID token is read, so
 *    nothing survives to be silently restored on the next app launch
 *  - `signInSilently` / `hasPreviousSignIn` are deliberately never called
 *
 * The BlinkMoney JWT remains the only thing that identifies the user.
 */

export type GoogleVerifyFailureReason =
  /** User dismissed the account picker. Not an error — say nothing scary. */
  | 'cancelled'
  /** A picker is already open; ignore the second tap. */
  | 'in_progress'
  /** Play Services missing/outdated, or client IDs not configured. */
  | 'unavailable'
  /**
   * Google rejected the app itself (Android DEVELOPER_ERROR / status 10): no
   * OAuth client exists for this package + signing SHA-1, or the web client ID
   * belongs to a different Cloud project. A build/console problem, never
   * something the user can retry their way out of.
   */
  | 'misconfigured'
  /** Anything else, including no ID token coming back. */
  | 'failed';

export type GoogleVerifyResult =
  | { status: 'success'; idToken: string }
  | {
      status: 'failed';
      reason: GoogleVerifyFailureReason;
      /** Raw native status code, for logs. Never user-facing. */
      code?: string;
    };

/**
 * Android `CommonStatusCodes.DEVELOPER_ERROR`. Not exported by the SDK's
 * `statusCodes`, so it would otherwise fall through to a generic failure and
 * hide the single most common setup mistake.
 */
const ANDROID_DEVELOPER_ERROR = '10';

/**
 * Client IDs layer the same way `api_url_override` does: Remote Config first,
 * then whatever the build resolved. An empty Remote Config value means "keep
 * the build's value" rather than blanking a working client ID, so a cold start
 * with no network still works.
 *
 * Remote Config is scoped to a *Firebase project*, not to APP_ENV.
 *
 * Android resolves per channel (dev→blinkmoney-dev, uat→blinkmoney-uat,
 * prod→blinkmoney-prod), so an override there is always env-correct. iOS uses
 * the prod `GoogleService-Info.plist` on *every* channel, so a uat iOS build
 * reads **prod's** Remote Config — and would pick up prod's client IDs.
 *
 * Harmless today only because there is a single shared iOS client; the moment
 * a UAT iOS client exists, a uat build would authenticate against prod's
 * audience and the uat backend would reject it. Ignore the override on the
 * platform/env combination where it cannot be trusted.
 */
function remoteOverrideTrusted(): boolean {
  return Platform.OS === 'android' || getAppEnv() === 'prod';
}

/**
 * The web client for this build.
 *
 * The audience has to follow the backend, not the channel name: core-server
 * accepts exactly one web client, so a build talking to a different host than
 * its channel's default needs that host's client or every token is rejected.
 * `SecretsService` already pairs the two for the URL baked into the build; the
 * only thing left to handle here is `api_url_override` moving the backend at
 * runtime.
 *
 * Deliberately narrow — it changes the built-in pairing in exactly one case:
 *  - a client ID pinned on the build through EAS always wins
 *  - an override to a host with no known client leaves the build's value alone,
 *    rather than guessing an audience for a backend we know nothing about
 */
function buildWebClientId(): string {
  const fromBuild = SecretsService.get('googleWebClientId');
  if (SecretsService.isInjected('googleWebClientId')) return fromBuild;

  const override = ConfigService.getString(CONFIG_KEYS.apiUrlOverride, '');
  if (!override) return fromBuild;
  return googleWebClientIdForApiUrl(override) ?? fromBuild;
}

function clientIds(): { webClientId: string; iosClientId: string } {
  const remote = remoteOverrideTrusted();
  const fromRemote = (key: ConfigKey): string =>
    remote ? ConfigService.getString(key, '') : '';

  return {
    webClientId:
      fromRemote(CONFIG_KEYS.googleWebClientId) || buildWebClientId(),
    iosClientId:
      fromRemote(CONFIG_KEYS.googleIosClientId) ||
      SecretsService.get('googleIosClientId'),
  };
}

/**
 * The audience this build will present, for diagnostics only.
 *
 * Public identifier, and only the client's numeric prefix is returned — enough
 * to tell a uat token from a prod one in a log line, without pasting a full
 * credential into analytics.
 */
export function googleAudienceTag(): string {
  const { webClientId, iosClientId } = clientIds();
  const id = Platform.OS === 'ios' ? iosClientId : webClientId;
  const prefix = id.split('.')[0] ?? '';
  return prefix ? prefix.slice(-8) : 'none';
}

/** True when this build has the client IDs needed for the Google option. */
export function isGoogleEmailVerifyAvailable(): boolean {
  // The web target has no native Google module wired up here; email OTP covers it.
  if (Platform.OS === 'web') return false;
  const { webClientId, iosClientId } = clientIds();
  return Boolean(webClientId && (Platform.OS !== 'ios' || iosClientId));
}

/** The pair the SDK was last configured with, so a live change re-applies. */
let configuredWith: string | null = null;

function configureOnce(): void {
  const { webClientId, iosClientId } = clientIds();
  const signature = `${webClientId}|${iosClientId}`;
  // Not a plain boolean latch: Remote Config can rotate the IDs mid-session,
  // and the SDK would otherwise keep using the ones from the first call.
  if (configuredWith === signature) return;

  GoogleSignin.configure({
    // Server client ID. On Android this is also the audience core-server
    // validates the returned ID token against.
    webClientId,
    iosClientId,
    // Identity only. The platform baseline (openid/email/profile) is the floor;
    // nothing beyond it is requested — no Drive, Contacts, Gmail or Calendar.
    scopes: [],
    // No serverAuthCode and therefore no long-lived Google access. We want a
    // one-shot assertion, not an API grant.
    offlineAccess: false,
  });
  configuredWith = signature;
}

/**
 * Opens the account picker and returns the ID token.
 *
 * The Google session is torn down before returning: the JWT stays valid (it is
 * self-contained), but no Google credential is left on the device.
 */
export async function requestGoogleIdToken(): Promise<GoogleVerifyResult> {
  if (!isGoogleEmailVerifyAvailable()) {
    return { status: 'failed', reason: 'unavailable' };
  }

  try {
    configureOnce();

    if (Platform.OS === 'android') {
      await GoogleSignin.hasPlayServices({
        showPlayServicesUpdateDialog: true,
      });
    }

    const response = await GoogleSignin.signIn();
    if (response.type === 'cancelled') {
      await forgetGoogleSession();
      return { status: 'failed', reason: 'cancelled' };
    }

    const idToken = response.data.idToken;
    await forgetGoogleSession();

    if (!idToken) {
      // Sign-in succeeded but Google issued no ID token — the web client ID is
      // missing or belongs to another Cloud project.
      return { status: 'failed', reason: 'misconfigured' };
    }
    return { status: 'success', idToken };
  } catch (error) {
    await forgetGoogleSession();
    return { status: 'failed', ...classify(error) };
  }
}

function classify(error: unknown): {
  reason: GoogleVerifyFailureReason;
  code?: string;
} {
  const code = (error as NativeModuleError | undefined)?.code;
  if (!code) return { reason: 'failed' };
  if (code === statusCodes.SIGN_IN_CANCELLED)
    return { reason: 'cancelled', code };
  if (code === statusCodes.IN_PROGRESS) return { reason: 'in_progress', code };
  if (code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
    return { reason: 'unavailable', code };
  }
  if (code === ANDROID_DEVELOPER_ERROR)
    return { reason: 'misconfigured', code };
  // Keep the raw code on the result: without it every setup mistake logs as an
  // indistinguishable "google_signin_failed".
  return { reason: 'failed', code };
}

/**
 * Drop any Google credential the SDK cached. Best-effort: failing to clear it
 * must never fail the verification the user just completed.
 */
async function forgetGoogleSession(): Promise<void> {
  try {
    await GoogleSignin.signOut();
  } catch {
    // Nothing depends on this succeeding — the ID token is already in hand and
    // BlinkMoney's own session is untouched either way.
  }
}
