import { logEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { resolveReferrerQueryOptions } from '@/api/queries/rewards/useResolveReferrer';
import { logApiError } from '@/lib/observability';
import {
  selectAutoReferralCode,
  useReferralAttributionStore,
} from '@/store/onboarding';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';

const FLOW = 'signup_mobile_verify';

export interface UseAutoReferral {
  /** Code obtained by the install/deep-link flow, or `''`. */
  code: string;
  /**
   * True while an automatic referral owns the referral slot. The manual CTA and
   * input stay hidden for exactly this long.
   */
  active: boolean;
  /** True while the automatic code is being checked for the first time. */
  resolving: boolean;
  /** Referrer's display name, once the API has confirmed the code. */
  referrerName: string | null;
  /**
   * Resolve the automatic code now, reusing the cached verdict when there is
   * one. Returns the code to attribute the signup to, or `''`.
   */
  resolveForSubmit: () => Promise<string>;
}

/**
 * Validation and lifecycle for a referral code the app obtained by itself.
 *
 * Split out of `useMobileInput` because it answers a different question. The
 * manual path asks "is what the user is typing a real code?" on every
 * keystroke; this asks "is the one code we were handed real?" exactly once, and
 * the answer is persisted, so a reload, a navigation or a killed app does not
 * buy another round of API calls.
 *
 * A code is never trusted for having arrived through a link. It reaches
 * `active` only while unrejected, and the signup is attributed to it only after
 * `GET /referrals/referrer` has said yes.
 */
export function useAutoReferral(): UseAutoReferral {
  const queryClient = useQueryClient();

  // Primitive selectors on purpose — see `selectAutoReferralCode`.
  const code = useReferralAttributionStore(selectAutoReferralCode);
  const status = useReferralAttributionStore((state) => state.status);
  const storedReferrerName = useReferralAttributionStore(
    (state) => state.referrerName,
  );

  const [resolving, setResolving] = useState(false);
  /**
   * The lookup itself failed — offline, timeout, 5xx. The verdict is unknown,
   * which is not the same as invalid, so the automatic path stands down for
   * this mount and the manual field comes back rather than the screen showing
   * a referral it cannot vouch for. A later mount tries again.
   */
  const [unavailable, setUnavailable] = useState(false);

  /** Code whose lookup has already been started during this mount. */
  const attempted = useRef<string>('');

  const settled = status === 'validated' || status === 'rejected';

  const resolveOnce = useCallback(
    async (target: string): Promise<boolean> => {
      const store = useReferralAttributionStore.getState();
      try {
        const result = await queryClient.fetchQuery(
          resolveReferrerQueryOptions(target),
        );
        if (result.valid) {
          store.markValidated(target, result.referrerName);
          logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_AUTO_VALIDATED, {
            source: store.source ?? 'unknown',
            has_referrer_name: Boolean(result.referrerName),
          });
          return true;
        }
        store.markRejected(target);
        logEvent(ANALYTICS_EVENT_NAMES.REFERRAL_AUTO_REJECTED, {
          source: store.source ?? 'unknown',
        });
        return false;
      } catch (error) {
        // Left `pending` deliberately: writing `rejected` here would burn a
        // real referral because the network was down for a moment.
        logApiError(error, {
          api: 'referrals/referrer',
          flow: FLOW,
          screen: 'mobile',
          action: 'resolve_auto_referrer',
          safePayload: { automatic: true },
        });
        setUnavailable(true);
        attempted.current = '';
        return false;
      }
    },
    [queryClient],
  );

  useEffect(() => {
    if (!code || settled) return;
    if (attempted.current === code) return;
    attempted.current = code;

    let cancelled = false;
    setResolving(true);
    void resolveOnce(code).finally(() => {
      if (!cancelled) setResolving(false);
    });

    return () => {
      cancelled = true;
    };
  }, [code, settled, resolveOnce]);

  // A fresh code supersedes an earlier failure.
  const [codeMarkedUnavailable, setCodeMarkedUnavailable] = useState(code);
  if (codeMarkedUnavailable !== code) {
    setCodeMarkedUnavailable(code);
    setUnavailable(false);
  }

  const resolveForSubmit = useCallback(async (): Promise<string> => {
    const current = selectAutoReferralCode(
      useReferralAttributionStore.getState(),
    );
    if (!current) return '';
    if (useReferralAttributionStore.getState().status === 'validated') {
      return current;
    }

    setResolving(true);
    try {
      return (await resolveOnce(current)) ? current : '';
    } finally {
      setResolving(false);
    }
  }, [resolveOnce]);

  const active = Boolean(code) && !unavailable && status !== 'rejected';

  return {
    code: active ? code : '',
    active,
    resolving: active && resolving,
    referrerName: active && status === 'validated' ? storedReferrerName : null,
    resolveForSubmit,
  };
}
