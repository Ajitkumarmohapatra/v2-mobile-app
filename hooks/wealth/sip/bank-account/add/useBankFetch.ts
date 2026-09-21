import { useInitiateBankFetchMutation } from '@/api/queries/user/useUsersQueries';
import { errorCopy } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import {
  isOnboardingOwnerGuardCurrentForUser,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { noteBankFetchOpened } from '@/lib/wealth/bank-fetch-status';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import {
  canReopenBankFetchLink,
  useWealthBankFetchStore,
} from '@/store/wealth';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import {
  useBankFetchStatusOwner,
  type BankFetchOutcome,
} from './useBankFetchStatusOwner';

const STILL_PENDING =
  'Your bank hasn’t confirmed the ₹1 request yet. Complete it in your UPI app and check status again.';
const ROW_PENDING =
  'Your ₹1 request succeeded. We’re saving the bank account it came from — check status again in a moment.';
const UNREADABLE =
  'We couldn’t check your bank just now. We’ll keep checking until the four-minute wait ends.';
const SAVED_UNCONFIRMED =
  'Your ₹1 request succeeded, but we couldn’t confirm the saved account in time. It will appear in your bank accounts shortly.';

interface UseBankFetchParams {
  userId: string | undefined;
  /**
   * The ₹1 pull settled on a saved account; the caller decides where to go.
   * The id is null when the server does not report which row it saved.
   */
  onSuccess: (bankAccountId: string | null) => void;
  /**
   * The pull succeeded but the saved row never showed before the deadline.
   * Fired the moment that happens, so the caller can invalidate the bank
   * list immediately rather than waiting for the user to tap a CTA.
   */
  onSavedUnconfirmed?: () => void;
}

/** Owns initiation and the outcome; the status owner owns the deadline. */
export function useBankFetch({
  userId,
  onSuccess,
  onSavedUnconfirmed,
}: UseBankFetchParams) {
  const initiate = useInitiateBankFetchMutation(userId);
  const focused = useIsFocused();
  const [error, setError] = useState<string>();
  const [failed, setFailed] = useState(false);
  /** The pull succeeded but the saved row never showed before the deadline. */
  const [savedUnconfirmed, setSavedUnconfirmed] = useState(false);
  /** Success has been handed to the caller; keep the waiting page up meanwhile. */
  const [handedOff, setHandedOff] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [recheckMessage, setRecheckMessage] = useState<string>();

  const isCurrent = useCallback(
    (guard: OnboardingOwnerGuard | null, transactionId?: string | null) => {
      if (!userId) return false;
      const checkpoint = useOnboardingBootstrapStore.getState();
      if (
        !isOnboardingOwnerGuardCurrentForUser(
          checkpoint,
          checkpoint.ownerGeneration,
          guard,
          useUserStore.getState().user?.id,
          userId,
        )
      )
        return false;
      return (
        transactionId === undefined ||
        useWealthBankFetchStore.getState().session.transactionId ===
          transactionId
      );
    },
    [userId],
  );

  const handleOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        setFailed(false);
        setError(undefined);
        setHandedOff(true);
        onSuccess(outcome.bankAccountId);
        return;
      }
      // Money moved and the account is being saved: no refund, and a retry
      // would debit the user again. Not a failure the user can act on.
      if (outcome.pullSucceeded) {
        setSavedUnconfirmed(true);
        onSavedUnconfirmed?.();
        setError(SAVED_UNCONFIRMED);
        return;
      }
      setFailed(true);
      setError(
        outcome.status === 'EXPIRED'
          ? 'We couldn’t confirm your bank account before the verification window ended. Any amount deducted will be refunded in 48 hrs.'
          : 'We couldn’t fetch your bank account. Any amount deducted will be refunded to your bank account in 48 hrs. Try again or enter your bank details manually.',
      );
      haptics.error();
    },
    [onSavedUnconfirmed, onSuccess],
  );
  const status = useBankFetchStatusOwner({
    enabled: focused,
    owner: 'bank_add',
    onOutcome: handleOutcome,
  });

  const openLink = useCallback(
    async (url: string, transactionId: string, guard: OnboardingOwnerGuard) => {
      noteBankFetchOpened(transactionId);
      const result = await WebBrowser.openBrowserAsync(url);
      if (!isCurrent(guard, transactionId) || result.type === 'opened') return;
      useWealthBankFetchStore.getState().markBankFetchReturned();
    },
    [isCurrent],
  );

  const start = useCallback(async () => {
    if (!userId) return;
    const guard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!guard || !isCurrent(guard)) return;
    setError(undefined);
    setRecheckMessage(undefined);
    setFailed(false);
    setSavedUnconfirmed(false);
    setHandedOff(false);
    setDismissed(false);
    const store = useWealthBankFetchStore.getState();
    const live = store.session;
    try {
      if (
        live.ownerUserId === userId &&
        live.ownerGeneration === guard.ownerGeneration &&
        canReopenBankFetchLink(live) &&
        live.verificationLink &&
        live.transactionId
      ) {
        store.clearBankFetchReturn();
        await openLink(live.verificationLink, live.transactionId, guard);
        return;
      }
      store.resetBankFetchSession();
      const result = await initiate.mutateAsync();
      if (!isCurrent(guard)) return;
      if (!result.transactionId || !result.verificationLink)
        throw new Error('Bank verification link was not returned');
      noteBankFetchOpened(result.transactionId);
      store.setBankFetchSession({
        ownerUserId: userId,
        ownerGeneration: guard.ownerGeneration,
        transactionId: result.transactionId,
        expiresAt: result.expiresAt,
        startedAt: Date.now(),
        verificationLink: result.verificationLink,
      });
      await openLink(result.verificationLink, result.transactionId, guard);
    } catch (cause) {
      if (!isCurrent(guard)) return;
      // A browser launch failure does not discard an already initiated ₹1 request.
      useWealthBankFetchStore.getState().markBankFetchReturned();
      logApiError(cause, {
        api: 'bank/verification/initiate',
        flow: 'wealth_bank_setup',
        screen: 'bank_add',
        action: 'initiate_bank_fetch',
        safePayload: {},
      });
      setError(
        errorCopy(cause, {
          fallback: 'We couldn’t open bank verification. Please try again.',
        }),
      );
      haptics.error();
    }
  }, [initiate, isCurrent, openLink, userId]);

  const recheck = useCallback(async () => {
    setRecheckMessage(undefined);
    const next = await status.recheck();
    if (!next) setRecheckMessage(UNREADABLE);
    else if (next.kind === 'pending') setRecheckMessage(STILL_PENDING);
    else if (next.kind === 'row_pending') setRecheckMessage(ROW_PENDING);
  }, [status]);
  const reset = useCallback(() => {
    setFailed(false);
    setSavedUnconfirmed(false);
    setHandedOff(false);
    setError(undefined);
    setRecheckMessage(undefined);
    setDismissed(true);
  }, []);

  return {
    pending:
      initiate.isPending ||
      handedOff ||
      (status.active && !dismissed && !status.unconfirmed && !status.degraded),
    failed,
    savedUnconfirmed,
    /** The ₹1 pull is done; only the saved row is still being written. */
    rowPending: status.status === 'row_pending',
    unconfirmed: status.unconfirmed && !dismissed,
    degraded: status.degraded && !dismissed,
    degradedMessage: UNREADABLE,
    rechecking: status.fetching,
    error,
    recheckMessage,
    start,
    recheck,
    reset,
  };
}
