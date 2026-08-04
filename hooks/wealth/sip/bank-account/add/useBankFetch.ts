import { useCallback, useState } from 'react';

import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { useInitiateBankFetchMutation } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { useHaptics } from '@/lib/haptics';
import { logApiError } from '@/lib/observability';
import { canResumeBankFetch, useWealthBankFetchStore } from '@/store/wealth';

import {
  type BankFetchOutcome,
  useBankFetchStatusOwner,
} from './useBankFetchStatusOwner';

const FLOW = 'wealth_bank_setup';

/** Copy per terminal status. Core-server sends no failure reason, only a status. */
const FAILURE_COPY: Record<
  Exclude<BankFetchStatus, 'CREATED' | 'SUCCESS'>,
  string
> = {
  FAILURE:
    "The ₹1 verification didn't go through. Try again, or enter your details manually.",
  EXPIRED:
    'That verification link expired. Start a fresh fetch, or enter your details manually.',
  ERROR:
    'Something went wrong while verifying your bank. Try again, or enter your details manually.',
};

const START_ERROR =
  "We couldn't start the bank fetch. Please retry, or enter your details manually.";

export interface UseBankFetch {
  /** True from initiate until the attempt reaches a terminal state. */
  pending: boolean;
  /** Terminal failure copy; undefined while pending or on success. */
  error: string | undefined;
  /** A live attempt the user stepped away from; tapping fetch resumes it. */
  resumable: boolean;
  start: () => Promise<void>;
  reset: () => void;
}

export interface UseBankFetchParams {
  /** Called once the ₹1 pull succeeds. The account row is created server-side. */
  onSuccess: () => void;
}

/**
 * ₹1 UPI bank fetch (Decentro RPD).
 *
 * `initiate` → open the UPI link → poll `bank/verification/status` until a
 * terminal state. Closing the browser is NOT success — only a `SUCCESS` status
 * is. The attempt is persisted so polling survives the hand-off to a UPI app,
 * and so we never poll before an attempt exists (that endpoint 404s otherwise).
 */
export function useBankFetch({ onSuccess }: UseBankFetchParams): UseBankFetch {
  const setSession = useWealthBankFetchStore((s) => s.setBankFetchSession);
  const resetSession = useWealthBankFetchStore((s) => s.resetBankFetchSession);

  const initiate = useInitiateBankFetchMutation();
  const { success: buzzSuccess, error: buzzError } = useHaptics();
  const isFocused = useIsFocused();
  const [error, setError] = useState<string | undefined>();
  // The user closed the waiting UI while the attempt is still live.
  const [dismissed, setDismissed] = useState(false);

  const handleOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        buzzSuccess();
        onSuccess();
        return;
      }
      setError(
        outcome.status === 'UNREADABLE'
          ? FAILURE_COPY.ERROR
          : FAILURE_COPY[outcome.status],
      );
      buzzError();
    },
    [buzzError, buzzSuccess, onSuccess],
  );

  const { active, status } = useBankFetchStatusOwner({
    enabled: isFocused,
    owner: 'bank_add',
    onOutcome: handleOutcome,
  });

  const start = useCallback(async () => {
    setError(undefined);
    setDismissed(false);

    // `initiate` fetches *and* verifies, so calling it again while an attempt
    // is still live would raise a second ₹1 request against the user's
    // account. A pending attempt is resumed by reopening its own link; only a
    // failed or expired one earns a fresh initiate.
    const live = useWealthBankFetchStore.getState().session;
    if (canResumeBankFetch(live) && live.verificationLink) {
      await WebBrowser.openBrowserAsync(live.verificationLink);
      return;
    }

    resetSession();
    try {
      const result = await initiate.mutateAsync();
      if (!result.verificationLink) {
        throw new Error('Bank verification link was not returned');
      }

      setSession({
        transactionId: result.transactionId,
        expiresAt: result.expiresAt,
        verificationLink: result.verificationLink,
      });

      // Dismissing the browser proves nothing — the poll above decides.
      await WebBrowser.openBrowserAsync(result.verificationLink);
    } catch (cause) {
      logApiError(cause, {
        api: 'bank/verification/initiate',
        flow: FLOW,
        screen: 'bank_add',
        action: 'initiate_bank_fetch',
        safePayload: {},
      });
      resetSession();
      // Offline and timeout get their own copy; anything else stays generic so
      // a provider message never reaches the user.
      setError(
        errorCopy(cause, {
          api: 'bank/verification/initiate',
          fallback: START_ERROR,
        }),
      );
      buzzError();
    }
  }, [buzzError, initiate, resetSession, setSession]);

  /**
   * Dismiss the waiting UI without abandoning the attempt.
   *
   * The session is deliberately kept: the ₹1 request may still be live in the
   * user's UPI app, and clearing it here would make the next tap call
   * `initiate` again — a second ₹1 request. Polling continues in the
   * background, so a late approval still resolves.
   */
  const reset = useCallback(() => {
    setError(undefined);
    if (canResumeBankFetch(useWealthBankFetchStore.getState().session)) {
      setDismissed(true);
      return;
    }
    resetSession();
  }, [resetSession]);

  return {
    pending:
      initiate.isPending || (active && !dismissed && status !== 'SUCCESS'),
    /** A live attempt the user stepped away from; tapping fetch resumes it. */
    resumable: active && dismissed,
    error,
    start,
    reset,
  };
}
