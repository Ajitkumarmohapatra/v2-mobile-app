import { useInitiateBankFetchMutation } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { noteBankFetchOpened } from '@/lib/wealth/bank-fetch-status';
import {
  canReopenBankFetchLink,
  useWealthBankFetchStore,
} from '@/store/wealth';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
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

const UNREADABLE_COPY =
  "We couldn't check the ₹1 request with your bank just now. Check again in a moment, or enter your details manually.";

export interface UseBankFetch {
  /** True from initiate until the attempt reaches a terminal state. */
  pending: boolean;
  /**
   * The user is back from the UPI app and the ₹1 request was never confirmed.
   * The screen owes them a way out here, not more waiting.
   */
  unconfirmed: boolean;
  /**
   * The attempt is live but its status cannot be read. Not a failure — the
   * screen offers another check, and the attempt is deliberately kept so a
   * retry cannot raise a second ₹1 request.
   */
  degraded: boolean;
  /** Copy for {@link degraded}. */
  degradedMessage: string;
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
  /** Leave the waiting UI, keeping the attempt alive in the background. */
  reset: () => void;
  /** Drop the attempt for good. Only for a caller that knows it is finished. */
  abandon: () => void;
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
      setError(FAILURE_COPY[outcome.status]);
      haptics.error();
    },
    [onSuccess],
  );

  const {
    active,
    status,
    unconfirmed,
    degraded,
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

    /**
     * Re-open the same link only while the user has never left with it.
     *
     * `initiate` fetches *and* verifies, so re-calling it under a genuinely
     * untouched attempt would raise a second ₹1 request — that guard stays.
     * Once the user has been handed off and come back without a verdict, the
     * opposite is true: that transaction is spent (its payment page shows its
     * own failure) and the server only ever refreshes the *latest* attempt, so
     * re-opening the link parks the user on a dead page against a row that can
     * no longer move. A new attempt is the only thing that can still resolve.
     *
     * Read before anything is cleared: the return mark is what decides this,
     * so clearing it first would make every attempt look untouched and hand
     * the spent link straight back.
     */
    const live = useWealthBankFetchStore.getState().session;
    if (canReopenBankFetchLink(live) && live.verificationLink) {
      // Reopening the link is a fresh wait, not a continuation of the abandoned
      // one — otherwise the recovery state would still be showing on return.
      clearReturn();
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
   * Step away from the ₹1 check — without abandoning it.
   *
   * This is what "enter details manually" does, and the ₹1 request may still be
   * sitting unanswered in the user's UPI app. The session is therefore kept and
   * polling continues, so a late approval still resolves into an account rather
   * than leaving the user to type in one they are about to be given anyway.
   *
   * Dropping the attempt here was wrong for two reasons: the next tap would
   * call `initiate` and raise a *second* ₹1 request, and a user who typed their
   * details while the first one landed would end up with the same bank added
   * twice. Retrying already abandons the attempt where it belongs — inside
   * {@link start}, which re-initiates precisely because a returned transaction
   * is spent.
   */
  const reset = useCallback(() => {
    setError(undefined);
    setRecheckMessage(undefined);
    setDismissed(true);
  }, []);

  /**
   * Drop the attempt outright.
   *
   * For the one caller that knows it is over: the account row has appeared, so
   * whatever the status endpoint still has to say about this transaction is
   * history, and leaving it live would keep a poll running against it.
   */
  const abandon = useCallback(() => {
    setError(undefined);
    setRecheckMessage(undefined);
    setDismissed(false);
    resetSession();
  }, [resetSession]);

  return {
    pending:
      initiate.isPending ||
      (active &&
        !dismissed &&
        !unconfirmed &&
        !degraded &&
        status !== 'SUCCESS'),
    unconfirmed: unconfirmed && !dismissed,
    degraded: degraded && !unconfirmed && !dismissed,
    degradedMessage: UNREADABLE_COPY,
    /** A live attempt the user stepped away from; tapping fetch resumes it. */
    resumable: active && dismissed,
    error,
    recheckMessage,
    rechecking: statusFetching,
    start,
    recheck,
    reset,
    abandon,
  };
}
