import { useInitiateBankFetchMutation } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  completeProviderBankOutcome,
  isOnboardingOwnerGuardCurrentForUser,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { noteBankFetchOpened } from '@/lib/wealth/bank-fetch-status';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import {
  canReopenBankFetchLink,
  hasPendingBankFetchReconciliation,
  isBankFetchCompletionFresh,
  useWealthBankFetchStore,
  type WealthBankFetchCompletion,
} from '@/store/wealth';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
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
  /** SUCCESS is known, but its authoritative bank-list reconciliation failed. */
  reconciliationRequired: boolean;
  start: (baselineBankAccountIds: readonly string[]) => Promise<void>;
  /** Re-read the status on the user's word that they already approved it. */
  recheck: () => Promise<void>;
  /** Retry only the completed attempt's list reconciliation; never initiate ₹1 again. */
  retryReconciliation: () => Promise<void>;
  /** Leave the waiting UI, keeping the attempt alive in the background. */
  reset: () => void;
  /** Drop the attempt for good. Only for a caller that knows it is finished. */
  abandon: () => void;
}

export interface UseBankFetchParams {
  userId: string | undefined;
  /** Called once the ₹1 pull succeeds. The account row is created server-side. */
  onSuccess: () => void;
  /** Reconcile the full row list once before success is allowed to navigate. */
  reconcileSuccess: () => Promise<boolean>;
}

/**
 * ₹1 UPI bank fetch (Decentro RPD).
 *
 * `initiate` → open the UPI link → poll `bank/verification/status` until a
 * terminal state. Closing the browser is NOT success — only a `SUCCESS` status
 * is. The attempt is persisted so polling survives the hand-off to a UPI app,
 * and so we never poll before an attempt exists (that endpoint 404s otherwise).
 */
/**
 * Whether a finished ₹1 attempt is still worth reconciling.
 *
 * Bounded on purpose. An unbounded "a completion exists" check latched this on
 * forever: once one reconciliation failed, every later tap on "Fetch from bank"
 * retried that dead attempt instead of starting a new one, and the user could
 * not get out of it. A completion is only ours to finish while it is fresh and
 * belongs to this user.
 */
function isRecoverableBankFetchCompletion(
  completion: WealthBankFetchCompletion,
  userId: string | undefined,
): boolean {
  return Boolean(
    userId &&
    completion.ownerUserId === userId &&
    hasPendingBankFetchReconciliation(completion) &&
    isBankFetchCompletionFresh(completion),
  );
}

export function useBankFetch({
  userId,
  onSuccess,
  reconcileSuccess,
}: UseBankFetchParams): UseBankFetch {
  const setSession = useWealthBankFetchStore((s) => s.setBankFetchSession);
  const resetSession = useWealthBankFetchStore((s) => s.resetBankFetchSession);
  const markReturned = useWealthBankFetchStore((s) => s.markBankFetchReturned);
  const clearReturn = useWealthBankFetchStore((s) => s.clearBankFetchReturn);
  const lastCompletion = useWealthBankFetchStore((s) => s.lastCompletion);

  const initiate = useInitiateBankFetchMutation(userId);
  const isFocused = useIsFocused();
  const [error, setError] = useState<string | undefined>();
  const [recheckMessage, setRecheckMessage] = useState<string | undefined>();
  const [reconciliationRequired, setReconciliationRequired] = useState(() =>
    isRecoverableBankFetchCompletion(
      useWealthBankFetchStore.getState().lastCompletion,
      userId,
    ),
  );
  const [reconciling, setReconciling] = useState(false);
  const reconciliationInFlight = useRef(false);
  // The user closed the waiting UI while the attempt is still live.
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    setReconciliationRequired(
      isRecoverableBankFetchCompletion(lastCompletion, userId),
    );
  }, [lastCompletion, userId]);

  const bankFetchAttemptIsCurrent = useCallback(
    (
      guard: OnboardingOwnerGuard | null,
      expectedUserId: string,
      transactionId?: string | null,
    ) => {
      const checkpoint = useOnboardingBootstrapStore.getState();
      if (
        !isOnboardingOwnerGuardCurrentForUser(
          checkpoint,
          checkpoint.ownerGeneration,
          guard,
          useUserStore.getState().user?.id,
          expectedUserId,
        )
      ) {
        return false;
      }
      if (transactionId === undefined) return true;
      return (
        useWealthBankFetchStore.getState().session.transactionId ===
        transactionId
      );
    },
    [],
  );

  const runSuccessReconciliation = useCallback(async () => {
    if (!userId) return;
    const attemptGuard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!bankFetchAttemptIsCurrent(attemptGuard, userId)) return;
    if (reconciliationInFlight.current) return;
    reconciliationInFlight.current = true;
    setReconciling(true);
    setError(undefined);
    try {
      const accepted = await completeProviderBankOutcome(
        'SUCCESS',
        reconcileSuccess,
        onSuccess,
      );
      if (!bankFetchAttemptIsCurrent(attemptGuard, userId)) return;
      if (!accepted) throw new Error('Bank reconciliation was superseded');
      setReconciliationRequired(false);
    } catch (cause) {
      if (!bankFetchAttemptIsCurrent(attemptGuard, userId)) return;
      logApiError(cause, {
        api: 'users/:id/bank-accounts',
        flow: FLOW,
        screen: 'bank_add',
        action: 'reconcile_bank_fetch_success',
        safePayload: {},
      });
      setReconciliationRequired(true);
      setError(
        "We couldn't confirm the fetched bank account. Please check again.",
      );
      haptics.error();
    } finally {
      if (bankFetchAttemptIsCurrent(attemptGuard, userId)) {
        reconciliationInFlight.current = false;
        setReconciling(false);
      }
    }
  }, [bankFetchAttemptIsCurrent, onSuccess, reconcileSuccess, userId]);

  const handleOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        void runSuccessReconciliation();
        return;
      }
      setError(FAILURE_COPY[outcome.status]);
      haptics.error();
    },
    [runSuccessReconciliation],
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
    (
      result: WebBrowser.WebBrowserResult,
      attemptGuard: OnboardingOwnerGuard,
      expectedUserId: string,
      transactionId: string | null,
    ) => {
      if (result.type === 'opened') return;
      if (
        !bankFetchAttemptIsCurrent(attemptGuard, expectedUserId, transactionId)
      )
        return;
      markReturned();
    },
    [bankFetchAttemptIsCurrent, markReturned],
  );

  const start = useCallback(
    async (baselineBankAccountIds: readonly string[]) => {
      if (!userId) return;
      const attemptGuard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(userId);
      if (!attemptGuard || !bankFetchAttemptIsCurrent(attemptGuard, userId)) {
        return;
      }
      if (reconciliationRequired) {
        await runSuccessReconciliation();
        return;
      }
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
      if (
        live.ownerUserId === userId &&
        live.ownerGeneration === attemptGuard.ownerGeneration &&
        canReopenBankFetchLink(live) &&
        live.verificationLink
      ) {
        // Reopening the link is a fresh wait, not a continuation of the abandoned
        // one — otherwise the recovery state would still be showing on return.
        clearReturn();
        noteBankFetchOpened(live.transactionId);
        const browserResult = await WebBrowser.openBrowserAsync(
          live.verificationLink,
        );
        if (
          !bankFetchAttemptIsCurrent(attemptGuard, userId, live.transactionId)
        )
          return;
        noteBrowserClosed(
          browserResult,
          attemptGuard,
          userId,
          live.transactionId,
        );
        return;
      }

      resetSession();
      try {
        const result = await initiate.mutateAsync();
        if (!bankFetchAttemptIsCurrent(attemptGuard, userId)) return;
        if (!result.verificationLink) {
          throw new Error('Bank verification link was not returned');
        }

        // Recorded before the session lands, so the status owner can never see a
        // live attempt this run opened and mistake it for one it inherited.
        noteBankFetchOpened(result.transactionId);
        setSession({
          ownerUserId: userId,
          ownerGeneration: attemptGuard.ownerGeneration,
          baselineBankAccountIds: [...baselineBankAccountIds],
          transactionId: result.transactionId,
          expiresAt: result.expiresAt,
          startedAt: Date.now(),
          verificationLink: result.verificationLink,
        });

        // Dismissing the browser proves nothing — the poll above decides. It is
        // still the moment the user is back, which is what bounds the wait.
        const browserResult = await WebBrowser.openBrowserAsync(
          result.verificationLink,
        );
        if (
          !bankFetchAttemptIsCurrent(attemptGuard, userId, result.transactionId)
        )
          return;
        noteBrowserClosed(
          browserResult,
          attemptGuard,
          userId,
          result.transactionId,
        );
      } catch (cause) {
        if (!bankFetchAttemptIsCurrent(attemptGuard, userId)) return;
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
    },
    [
      clearReturn,
      bankFetchAttemptIsCurrent,
      initiate,
      noteBrowserClosed,
      reconciliationRequired,
      resetSession,
      runSuccessReconciliation,
      setSession,
      userId,
    ],
  );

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
      reconciling ||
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
    reconciliationRequired,
    error,
    recheckMessage,
    rechecking: statusFetching,
    start,
    recheck,
    retryReconciliation: runSuccessReconciliation,
    reset,
    abandon,
  };
}
