/**
 * Magic-login links — the link itself.
 *
 * A magic link is a URL we mint for one person and send over email, SMS or
 * push: `…/app-login?userId=<id>&token=<jwt>&referralCode=<code>`. Tapping it
 * has to end with that person signed in on this device, with no OTP round trip.
 *
 * Everything in this file is parsing and URL building. Nothing here trusts the
 * link: a well-formed link produces a *candidate* session, and only
 * `GET /users/{id}` answering with that same id makes it a real one — see
 * `hooks/auth/useAppLogin`.
 */

/** Route the link resolves to, on the web and as a deep link. */
export const APP_LOGIN_PATH = '/app-login';

/** Native deep-link scheme for the app — see `app.json` `scheme`. */
export const APP_SCHEME = 'blinkmoney';

/**
 * Marks a web load that has already offered the native app and must not offer
 * it again. Chrome's `browser_fallback_url` sends the visitor back here with
 * it set when no app answered the intent — see `app-login-handoff`.
 */
export const APP_LOGIN_HANDOFF_PARAM = 'handoff';
export const APP_LOGIN_HANDOFF_DONE = 'web';

/**
 * Ceilings, not formats.
 *
 * The token is a bearer credential minted by core-server and the id is a Mongo
 * ObjectId today; pinning either shape here would turn a backend format change
 * into a login outage. Length caps only, so a hostile link cannot push an
 * unbounded string into storage or into a header.
 */
const MAX_TOKEN_LENGTH = 10_000;
const MAX_USER_ID_LENGTH = 256;

export interface AppLoginParams {
  userId: string;
  token: string;
  /** Present only on links minted with one; v1 links usually carry it. */
  refreshToken?: string;
  /** Optional referral rider — captured, never required for the login. */
  referralCode?: string;
}

/**
 * Why a link could not be used.
 *
 * - `absent` — no login parameters at all. Somebody opened `/app-login`
 *   directly, or the query was stripped in transit by a link wrapper.
 * - `incomplete` — some parameters arrived and some did not, or one was longer
 *   than anything we would ever mint. A truncated or edited link.
 */
export type AppLoginRejection = 'absent' | 'incomplete';

export type AppLoginParseResult =
  | { ok: true; params: AppLoginParams }
  | { ok: false; reason: AppLoginRejection };

export type AppLoginSearchParams = Record<
  string,
  string | string[] | undefined
>;

/**
 * First value under a key.
 *
 * expo-router hands back an array when a key repeats, and `?token=A&token=B` is
 * exactly how a tampered link would try to slip a second credential past a
 * naive reader. Taking the first and ignoring the rest matches
 * `parseQueryParams` in the referral pipeline, so the two cannot disagree.
 */
function first(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return typeof raw === 'string' ? raw.trim() : '';
}

/** True when any login parameter is present, whatever state it is in. */
export function hasAppLoginParams(search: AppLoginSearchParams): boolean {
  return Boolean(first(search.userId) || first(search.token));
}

/** True when this web load has already been through the native handoff. */
export function isHandoffSettled(search: AppLoginSearchParams): boolean {
  return first(search[APP_LOGIN_HANDOFF_PARAM]) === APP_LOGIN_HANDOFF_DONE;
}

export function parseAppLoginParams(
  search: AppLoginSearchParams,
): AppLoginParseResult {
  const userId = first(search.userId);
  const token = first(search.token);
  const refreshToken = first(search.refreshToken);
  const referralCode = first(search.referralCode);

  if (!userId && !token) return { ok: false, reason: 'absent' };
  if (!userId || !token) return { ok: false, reason: 'incomplete' };
  if (
    userId.length > MAX_USER_ID_LENGTH ||
    token.length > MAX_TOKEN_LENGTH ||
    refreshToken.length > MAX_TOKEN_LENGTH
  ) {
    return { ok: false, reason: 'incomplete' };
  }

  return {
    ok: true,
    params: {
      userId,
      token,
      ...(refreshToken ? { refreshToken } : {}),
      ...(referralCode ? { referralCode } : {}),
    },
  };
}

/**
 * Stable identity of one link, for "have I already spent this?".
 *
 * The referral code is deliberately out: the same credentials arriving twice
 * with different riders are still the same login, and re-running the session
 * swap for a rider would sign the user in a second time mid-navigation.
 */
export function appLoginKey(params: AppLoginParams): string {
  return `${params.userId}:${params.token}:${params.refreshToken ?? ''}`;
}

function loginQuery(params: AppLoginParams): URLSearchParams {
  const query = new URLSearchParams();
  query.set('userId', params.userId);
  query.set('token', params.token);
  if (params.refreshToken) query.set('refreshToken', params.refreshToken);
  if (params.referralCode) query.set('referralCode', params.referralCode);
  return query;
}

/** `blinkmoney://app-login?…` — the same link, aimed at the installed app. */
export function appLoginDeepLink(params: AppLoginParams): string {
  return `${APP_SCHEME}:/${APP_LOGIN_PATH}?${loginQuery(params).toString()}`;
}

/** The same link on the current web origin, flagged as handoff-settled. */
export function appLoginWebFallbackUrl(
  params: AppLoginParams,
  origin: string,
): string {
  const query = loginQuery(params);
  query.set(APP_LOGIN_HANDOFF_PARAM, APP_LOGIN_HANDOFF_DONE);
  return `${origin.replace(/\/+$/, '')}${APP_LOGIN_PATH}?${query.toString()}`;
}
