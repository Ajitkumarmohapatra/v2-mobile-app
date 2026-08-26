import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { AuthError } from '@/api/errors';
import { applyUser } from '@/api/queries/user/users-cache';
import { getUserApi } from '@/api/services/users.service';
import type { User } from '@/api/types/user.types';
import {
  APP_LOGIN_HANDOFF_PARAM,
  APP_SCHEME,
  appLoginKey,
  isHandoffSettled,
  parseAppLoginParams,
  type AppLoginParams,
  type AppLoginParseResult,
  type AppLoginSearchParams,
} from '@/lib/auth/app-login';
import {
  resolveAppLoginHandoff,
  scrubAppLoginUrl,
  startAppLoginHandoff,
} from '@/lib/auth/app-login-handoff';
import { errorCopy } from '@/lib/errors';
import { queryClient } from '@/lib/http';
import { logWarn } from '@/lib/observability';
import { captureReferralFromLink } from '@/lib/rewards';
import { AppRoute, href } from '@/lib/routes';
import { useAuthRequiredStore, useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { clearAllStores } from '@/store/reset-stores';
import { useUserStore } from '@/store/user';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Magic-link login, end to end.
 *
 * The whole screen is this hook plus a spinner. What it does, in order:
 *
 *  1. Reads the link and takes the credentials out of the address bar.
 *  2. On Android web, offers the installed app first (see `app-login-handoff`).
 *  3. **Proves the token before installing it** — `GET /users/{id}` is sent with
 *     the link's token in an explicit header and `requiresAuth: false`, so a
 *     forged or expired link never reaches the auth store and can never
 *     displace the session already on the device.
 *  4. Installs the session and hands navigation back to `/`.
 *
 * Step 4 is the one thing this screen deliberately does *not* decide for
 * itself. `app/index.tsx` already resolves where a session belongs — signup
 * step, onboarding checkpoint or Home — and a second opinion here is how a deep
 * link starts routing people past steps they still owe us. v1 duplicated that
 * decision (`getPostLoginRoute`) and drifted from it.
 */

export type AppLoginPhase =
  /** Offering the installed app to an Android web visitor. */
  | 'handoff'
  /** Proving the link and installing the session. */
  | 'signing-in'
  /** The link could not be used. */
  | 'error';

/** Why a link was refused. Never carries the token or the link itself. */
type AppLoginFailure =
  | 'absent'
  | 'incomplete'
  | 'unauthorized'
  | 'identity_mismatch'
  | 'request_failed';

export interface AppLoginError {
  title: string;
  description: string;
  /** A retry can plausibly succeed — a network or server fault, not a bad link. */
  retryable: boolean;
}

export interface UseAppLogin {
  phase: AppLoginPhase;
  error: AppLoginError | null;
  retrying: boolean;
  /** Re-run the exchange. Only offered while `error.retryable`. */
  retry: () => void;
  /** Skip the native handoff and sign in on this device instead. */
  continueHere: () => void;
  /** True when a session was already on this device before the link arrived. */
  hasExistingSession: boolean;
  /** Leave the link behind and open the app with the session already here. */
  continueToApp: () => void;
  /** Abandon the link and start the normal OTP journey. */
  useMobileLogin: () => void;
}

const LINK_ERRORS: Record<
  Exclude<AppLoginFailure, 'request_failed'>,
  AppLoginError
> = {
  absent: {
    title: 'This link is missing its details',
    description:
      'Open the link from your email or SMS again — it needs to be tapped, not copied.',
    retryable: false,
  },
  incomplete: {
    title: "This login link isn't complete",
    description:
      'Part of it was lost on the way here. Open the original link again, or log in with your mobile number.',
    retryable: false,
  },
  unauthorized: {
    title: 'This login link has expired',
    description:
      'Login links are single-use and expire quickly. Log in with your mobile number to continue.',
    retryable: false,
  },
  identity_mismatch: {
    title: "This login link isn't valid",
    description:
      'We could not match it to an account. Log in with your mobile number to continue.',
    retryable: false,
  },
};

/**
 * Prove the link's token without installing it.
 *
 * `requiresAuth: false` stops the client attaching whatever token is already in
 * the store, so this call is answered for the link's user and nobody else.
 * `unauthorizedHandling: 'passthrough'` stops a 401 from running the global
 * session teardown — a bad link must not sign out the person holding the phone.
 */
function fetchLinkedUser(
  params: AppLoginParams,
  signal: AbortSignal,
): Promise<User> {
  return getUserApi(params.userId, {
    signal,
    requiresAuth: false,
    unauthorizedHandling: 'passthrough',
    headers: { Authorization: `Bearer ${params.token}` },
  });
}

/**
 * Install the proven session.
 *
 * The token is the last write on purpose. It is what the API client attaches
 * and what every gate reads as "signed in", so anything that observes it before
 * the identity behind it is in place sees a half-authenticated app — the exact
 * state `app/index.tsx` has to force a logout to escape. Same ordering as
 * `commitAuthenticatedMobileOtpSession`.
 */
function commitAppLoginSession(params: AppLoginParams, user: User): void {
  const auth = useAuthStore.getState();
  const incomingIsCurrent = useUserStore.getState().user?.id === user.id;

  // A magic link for a different person must never merge into the session on
  // the device. Cleared before anything of theirs is written, so no screen can
  // render one user's identity over the other's cached data.
  if (!incomingIsCurrent) clearAllStores();

  useOnboardingBootstrapStore.getState().claimOwner(user.id);
  // A 401 earlier in this app session may have raised the login surface; the
  // link just answered it.
  useAuthRequiredStore.getState().setShowAuthDrawer(false);

  // Through the shared write seam, so the query cache and the persisted store
  // hold the same profile and `/` does not refetch what we just read.
  applyUser(queryClient, user);

  const name = [user.firstName, user.lastName]
    .map((part) => part?.trim() ?? '')
    .filter(Boolean)
    .join(' ');
  // Read back rather than copied from the response: `GET /users/{id}` can
  // answer with a masked mobile (`+91******10`), and the user store is what
  // knows whether a real one is already on file. `AuthUser.phone` is handed
  // straight to CleverTap as an identity, so a mask must never reach it.
  const phone = useUserStore.getState().user?.mobile?.trim() ?? '';
  auth.setUser({
    id: user.id,
    ...(name ? { name } : {}),
    ...(phone ? { phone } : {}),
  });

  if (params.refreshToken) auth.setSession(params.token, params.refreshToken);
  else auth.setToken(params.token);
  auth.clearOtpRequest();
}

/**
 * Bank the link's referral code through the shared pipeline.
 *
 * Written as an invite link rather than straight into the store so it obeys the
 * same rules as every other automatic capture — canonical form, never
 * overwriting a code that has already been consumed. Run before the exchange:
 * the code describes how this person reached us, so a login that then fails is
 * no reason to lose it.
 */
function captureLinkReferral(params: AppLoginParams): void {
  if (!params.referralCode) return;
  captureReferralFromLink(
    `${APP_SCHEME}://invite?ref=${encodeURIComponent(params.referralCode)}`,
    Platform.OS === 'web' ? 'web_query' : 'deep_link',
  );
}

/**
 * Forget the link, everywhere it is still written down.
 *
 * Two writes, because there are two copies. `scrubAppLoginUrl` takes it out of
 * the address bar now, and `setParams` takes it out of the navigator's own
 * state — which is the copy that matters, because React Navigation rewrites the
 * URL from that state whenever it changes. Scrubbing the bar alone is undone by
 * the very next sync, and on web the navigation container's linking effect runs
 * after this screen's, so it is undone immediately.
 *
 * The hook reads the link from its own latch after this, never from the router.
 */
function forgetLinkParams(): void {
  scrubAppLoginUrl();
  try {
    router.setParams({
      userId: undefined,
      token: undefined,
      refreshToken: undefined,
      referralCode: undefined,
      [APP_LOGIN_HANDOFF_PARAM]: undefined,
    });
  } catch (error) {
    logWarn('[app-login] could not clear the link params', error);
  }
}

/**
 * Leave for `target` with nothing of the old session underneath.
 *
 * A magic link can arrive while the app is already open and several screens
 * deep — a half-finished SIP, someone else's profile. Those screens were
 * rendered for whoever was signed in a moment ago, so `replace` alone would
 * swap the top of the stack and leave the rest of it addressable by Back.
 * Flattening first is what makes the swap total.
 */
function resetTo(target: Href): void {
  try {
    if (router.canDismiss()) router.dismissAll();
  } catch (error) {
    logWarn('[app-login] could not flatten the stack', error);
  }
  router.replace(target);
}

export function useAppLogin(): UseAppLogin {
  const rawSearch = useLocalSearchParams() as AppLoginSearchParams;
  const searchKey = JSON.stringify(rawSearch);
  const latched = useRef<AppLoginParseResult>({ ok: false, reason: 'absent' });

  /**
   * The link, latched.
   *
   * The credentials are scrubbed out of the address bar as soon as they are
   * read, and a re-render after that would parse an empty query. Never
   * downgrading to `absent` is what keeps a retry — or any incidental
   * re-render — working on the link the user actually opened.
   */
  const link = useMemo(() => {
    const parsed = parseAppLoginParams(rawSearch);
    if (!parsed.ok && parsed.reason === 'absent') return latched.current;
    latched.current = parsed;
    return parsed;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchKey]);

  const handoffSettled = useRef(isHandoffSettled(rawSearch));

  // Seeded from the link rather than defaulted, so a link that was never usable
  // renders its card on the first frame instead of flashing a spinner at
  // someone who is not being signed in.
  const [phase, setPhase] = useState<AppLoginPhase>(() =>
    link.ok ? 'signing-in' : 'error',
  );
  const [error, setError] = useState<AppLoginError | null>(() =>
    link.ok ? null : LINK_ERRORS[link.reason],
  );
  const [attempt, setAttempt] = useState(0);
  const [retrying, setRetrying] = useState(false);

  const hasExistingSession = useAuthStore(
    (state) => Boolean(state.token) && Boolean(state.user?.id),
  );

  /** Guards the one-shot work against re-renders and StrictMode double-effects. */
  const startedRef = useRef<string | null>(null);

  const fail = useCallback((reason: AppLoginFailure, cause?: unknown) => {
    setError(
      reason === 'request_failed'
        ? {
            title: "We couldn't sign you in",
            description: errorCopy(cause, { api: 'users/detail' }),
            retryable: true,
          }
        : LINK_ERRORS[reason],
    );
    setPhase('error');
    logEvent(ANALYTICS_EVENT_NAMES.AUTH_MAGIC_LINK_FAILED, { reason });
  }, []);

  useEffect(() => {
    if (!link.ok) {
      // Nothing to spend and nothing to retry — settle straight into the card.
      if (startedRef.current !== link.reason) {
        startedRef.current = link.reason;
        fail(link.reason);
      }
      return;
    }

    const runKey = `${appLoginKey(link.params)}#${attempt}`;
    if (startedRef.current === runKey) return;
    startedRef.current = runKey;

    // Out of the URL and out of the navigator before anything can await.
    // Everything downstream reads `link`, which is already in memory.
    forgetLinkParams();
    captureLinkReferral(link.params);

    if (attempt === 0) {
      logEvent(ANALYTICS_EVENT_NAMES.AUTH_MAGIC_LINK_OPENED, {
        platform: Platform.OS,
        has_refresh_token: Boolean(link.params.refreshToken),
        has_referral: Boolean(link.params.referralCode),
        had_session: hasExistingSession,
        // True on the second web load of one link, after the browser found no
        // app to hand it to. Separable so the funnel is not read as two opens.
        handoff_settled: handoffSettled.current,
      });
    }

    const handoff = resolveAppLoginHandoff(link.params, {
      settled: handoffSettled.current,
    });
    if (handoff.kind !== 'none') {
      // The browser resolves this: the app opens, or it navigates to the
      // fallback, which is this route again with the handoff marked settled.
      // Only a browser that refuses the URL outright leaves us here.
      if (startAppLoginHandoff(handoff)) {
        setPhase('handoff');
        logEvent(ANALYTICS_EVENT_NAMES.AUTH_MAGIC_LINK_HANDED_OFF, {
          via: handoff.kind,
        });
        return;
      }
      handoffSettled.current = true;
    }

    const controller = new AbortController();
    setPhase('signing-in');
    setError(null);

    void (async () => {
      try {
        const user = await fetchLinkedUser(link.params, controller.signal);
        if (controller.signal.aborted) return;

        // The server is the only authority on whose token this is. A link whose
        // `userId` does not match the profile it unlocked is a link somebody
        // edited.
        if (user?.id !== link.params.userId) {
          logWarn('[app-login] token resolved to a different user');
          fail('identity_mismatch');
          return;
        }

        commitAppLoginSession(link.params, user);
        logEvent(ANALYTICS_EVENT_NAMES.AUTH_MAGIC_LINK_SUCCEEDED, {
          platform: Platform.OS,
          has_referral: Boolean(link.params.referralCode),
        });
        logEvent(ANALYTICS_EVENT_NAMES.AUTH_LOGIN_COMPLETED, {
          is_email: false,
        });

        // `/` owns where a session belongs — signup step, onboarding checkpoint
        // or Home. Back cannot return here: the credentials are spent.
        resetTo(href(AppRoute.Home));
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (cause instanceof AuthError) fail('unauthorized', cause);
        else fail('request_failed', cause);
      } finally {
        if (!controller.signal.aborted) setRetrying(false);
      }
    })();

    return () => {
      controller.abort();
      // Released along with the request it guards. An aborted run left no
      // trace, so the next mount of this effect — a retry, or React remounting
      // the tree — has to be allowed to start it again.
      startedRef.current = null;
    };
    // `hasExistingSession` is read for one analytics parameter and must not
    // re-run the exchange when the commit below flips it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, fail, link]);

  const retry = useCallback(() => {
    setRetrying(true);
    setAttempt((current) => current + 1);
  }, []);

  const continueHere = useCallback(() => {
    handoffSettled.current = true;
    setAttempt((current) => current + 1);
  }, []);

  const continueToApp = useCallback(() => {
    resetTo(href(AppRoute.Home));
  }, []);

  const useMobileLogin = useCallback(() => {
    // Only now, and only because the user asked for a different account. A
    // failed link is never on its own a reason to end the session on the
    // device — v1 signed people out on every rejected link.
    useAuthStore.getState().logout();
    useAuthRequiredStore.getState().setShowAuthDrawer(false);
    resetTo(href(AppRoute.SignupVerifyMobile));
  }, []);

  return {
    phase,
    error,
    retrying,
    retry,
    continueHere,
    hasExistingSession,
    continueToApp,
    useMobileLogin,
  };
}
