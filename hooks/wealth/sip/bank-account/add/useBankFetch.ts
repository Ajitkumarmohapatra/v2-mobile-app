import { useCallback, useState } from 'react';

import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { useInitiateBankFetchMutation } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { noteBankFetchOpened } from '@/lib/wealth/bank-fetch-status';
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

const STILL_PENDING_COPY =
  "Your bank hasn't confirmed the ₹1 request yet. Approve it in your UPI app and check again, retry the check, or enter your details manually.";

export interface UseBankFetch {
  /** True from initiate until the attempt reaches a terminal state. */
  pending: boolean;
  /**
   * The user is back from the UPI app and the ₹1 request was never confirmed.
   * The screen owes them a way out here, not more waiting.
   */
  unconfirmed: boolean;
  /** Terminal failure copy; undefined while pending or on success. */
  error: string | undefined;
  /** Result of the last manual "I've completed it" check, when it found nothing. */
  recheckMessage: string | undefined;
  /** True while a manual re-check is in flight. */
  rechecking: boolean;
  /** A live attempt the user stepped away from; tapping fetch resumes it. */
  resumable: boolean;
  start: () => Promise<void>;
  /** Re-read the status on the user's word that they already approved it. */
  recheck: () => Promise<void>;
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
  const markReturned = useWealthBankFetchStore((s) => s.markBankFetchReturned);
  const clearReturn = useWealthBankFetchStore((s) => s.clearBankFetchReturn);

  const initiate = useInitiateBankFetchMutation();
  const isFocused = useIsFocused();
  const [error, setError] = useState<string | undefined>();
  const [recheckMessage, setRecheckMessage] = useState<string | undefined>();
  // The user closed the waiting UI while the attempt is still live.
  const [dismissed, setDismissed] = useState(false);

  const handleOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        onSuccess();
        return;
      }
      setError(
        outcome.status === 'UNREADABLE'
          ? FAILURE_COPY.ERROR
          : FAILURE_COPY[outcome.status],
      );
      haptics.error();
    },
    [onSuccess],
  );

  const {
    active,
    status,
    unconfirmed,
    fetching: statusFetching,
    recheck: recheckStatus,
  } = useBankFetchStatusOwner({
    enabled: isFocused,
    owner: 'bank_add',
    onOutcome: handleOutcome,
  });

  /**
   * iOS resolves `openBrowserAsync` with `cancel`/`dismiss` when the sheet is
   * closed, which is a return signal in its own right. Android resolves with
   * `opened` the moment the tab appears — the user is still on their way to the
   * UPI app there, so only the AppState listener may speak for that platform.
   */
  const noteBrowserClosed = useCallback(
    (result: WebBrowser.WebBrowserResult) => {
      if (result.type === 'opened') return;
      markReturned();
    },
    [markReturned],
  );

  const start = useCallback(async () => {
    setError(undefined);
    setRecheckMessage(undefined);
    setDismissed(false);
    // Reopening the link is a fresh wait, not a continuation of the abandoned
    // one — otherwise the recovery state would still be showing on return.
    clearReturn();

    // `initiate` fetches *and* verifies, so calling it again while an attempt
    // is still live would raise a second ₹1 request against the user's
    // account. A pending attempt is resumed by reopening its own link; only a
    // failed or expired one earns a fresh initiate.
    const live = useWealthBankFetchStore.getState().session;
    if (canResumeBankFetch(live) && live.verificationLink) {
      noteBankFetchOpened(live.transactionId);
      noteBrowserClosed(
        await WebBrowser.openBrowserAsync(live.verificationLink),
      );
      return;
    }

    resetSession();
    try {
      const result = await initiate.mutateAsync();
      if (!result.verificationLink) {
        throw new Error('Bank verification link was not returned');
      }

      // Recorded before the session lands, so the status owner can never see a
      // live attempt this run opened and mistake it for one it inherited.
      noteBankFetchOpened(result.transactionId);
      setSession({
        transactionId: result.transactionId,
        expiresAt: result.expiresAt,
        startedAt: Date.now(),
        verificationLink: result.verificationLink,
      });

      // Dismissing the browser proves nothing — the poll above decides. It is
      // still the moment the user is back, which is what bounds the wait.
      noteBrowserClosed(
        await WebBrowser.openBrowserAsync(result.verificationLink),
      );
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
      haptics.error();
    }
  }, [clearReturn, initiate, noteBrowserClosed, resetSession, setSession]);

  /**
   * "I've completed it" — read the status once, now.
   *
   * A terminal status is applied by the owner's own effects, so this only has
   * to speak for the case they cannot: the attempt is still `CREATED`, which
   * means the bank has not confirmed the ₹1 request whatever the user believes.
   */
  const recheck = useCallback(async () => {
    setRecheckMessage(undefined);
    const next = await recheckStatus();
    if (!next || next === 'CREATED') setRecheckMessage(STILL_PENDING_COPY);
  }, [recheckStatus]);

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
    setRecheckMessage(undefined);
    if (canResumeBankFetch(useWealthBankFetchStore.getState().session)) {
      setDismissed(true);
      return;
    }
    resetSession();
  }, [resetSession]);

  return {
    pending:
      initiate.isPending ||
      (active && !dismissed && !unconfirmed && status !== 'SUCCESS'),
    unconfirmed: unconfirmed && !dismissed,
    /** A live attempt the user stepped away from; tapping fetch resumes it. */
    resumable: active && dismissed,
    error,
    recheckMessage,
    rechecking: statusFetching,
    start,
    recheck,
    reset,
  };
}
