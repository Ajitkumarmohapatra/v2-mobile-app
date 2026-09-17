import { BANK_ROW_WATCH_MS } from '@/api/poll-intervals';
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
import { BANK_FETCH_MAX_SESSION_MS } from '@/store/wealth/wealth.bank-fetch.store';
import { useIsFocused } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import {
  useBankFetchStatusOwner,
  type BankFetchOutcome,
} from './useBankFetchStatusOwner';

const STILL_PENDING =
  'Your bank hasn’t confirmed the ₹1 request yet. Complete it in your UPI app and check status again.';
const UNREADABLE =
  'We couldn’t check your bank just now. We’ll keep checking until the four-minute wait ends.';

interface UseBankFetchParams {
  userId: string | undefined;
  onSuccess: () => void;
  reconcileSuccess: () => Promise<'verified' | 'select_existing' | 'waiting'>;
}

/** Owns initiation and bank-list reconciliation; the status owner owns the deadline. */
export function useBankFetch({
  userId,
  onSuccess,
  reconcileSuccess,
}: UseBankFetchParams) {
  const completion = useWealthBankFetchStore((state) => state.lastCompletion);
  const initiate = useInitiateBankFetchMutation(userId);
  const focused = useIsFocused();
  const [error, setError] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [recheckMessage, setRecheckMessage] = useState<string>();
  const [reconciling, setReconciling] = useState(false);
  const [selectionRequired, setSelectionRequired] = useState(false);
  const reconcilingRef = useRef(false);
  const reconciliationRequired = Boolean(
    userId && completion.ownerUserId === userId && completion.completedAt,
  );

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

  const reconcile = useCallback(async () => {
    if (!userId || reconcilingRef.current) return;
    const guard = useOnboardingBootstrapStore
      .getState()
      .ensureOwnerGuard(userId);
    if (!isCurrent(guard)) return;
    reconcilingRef.current = true;
    setReconciling(true);
    setError(undefined);
    try {
      const result = await reconcileSuccess();
      if (!isCurrent(guard)) return;
      if (result === 'verified') {
        setFailed(false);
        setSelectionRequired(false);
        onSuccess();
        return;
      }
      if (result === 'select_existing') {
        setSelectionRequired(true);
        setFailed(false);
        setError(undefined);
        return;
      }
      setError(
        'Your ₹1 request succeeded. We’re checking the verified bank account. If it was already linked, choose it from your accounts.',
      );
    } catch (cause) {
      if (!isCurrent(guard)) return;
      logApiError(cause, {
        api: 'users/:id/bank-accounts',
        flow: 'wealth_bank_setup',
        screen: 'bank_add',
        action: 'reconcile_bank_fetch_success',
        safePayload: {},
      });
      setError(
        'Your ₹1 request succeeded, but we couldn’t load the bank account. Check status again.',
      );
    } finally {
      reconcilingRef.current = false;
      if (isCurrent(guard)) setReconciling(false);
    }
  }, [isCurrent, onSuccess, reconcileSuccess, userId]);

  const handleOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        void reconcile();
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
    [reconcile],
  );
  const status = useBankFetchStatusOwner({
    enabled: focused,
    owner: 'bank_add',
    onOutcome: handleOutcome,
  });

  // The row can arrive after RPD SUCCESS. Respect the list endpoint's slower
  // rate limit, and use the original deadline rather than starting another wait.
  useEffect(() => {
    if (!focused || !reconciliationRequired) return;
    const deadline =
      (completion.startedAt ?? completion.completedAt ?? 0) +
      BANK_FETCH_MAX_SESSION_MS;
    const expire = () => {
      const live = useWealthBankFetchStore.getState().lastCompletion;
      if (live.transactionId !== completion.transactionId) return;
      if (Date.now() < deadline) return;
      if (!selectionRequired) {
        setFailed(true);
        setError(
          'Your ₹1 request succeeded, but we couldn’t confirm the bank account within four minutes. Check status again or choose a linked account.',
        );
      }
    };
    expire();
    const poll = setInterval(() => {
      if (Date.now() >= deadline) return;
      void reconcile();
    }, BANK_ROW_WATCH_MS);
    const timeout = setTimeout(
      () => {
        clearInterval(poll);
        expire();
      },
      Math.max(0, deadline - Date.now()),
    );
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') expire();
    });
    return () => {
      clearInterval(poll);
      clearTimeout(timeout);
      subscription.remove();
    };
  }, [
    completion.completedAt,
    completion.startedAt,
    completion.transactionId,
    focused,
    reconcile,
    reconciliationRequired,
    selectionRequired,
  ]);

  const openLink = useCallback(
    async (url: string, transactionId: string, guard: OnboardingOwnerGuard) => {
      noteBankFetchOpened(transactionId);
      const result = await WebBrowser.openBrowserAsync(url);
      if (!isCurrent(guard, transactionId) || result.type === 'opened') return;
      useWealthBankFetchStore.getState().markBankFetchReturned();
    },
    [isCurrent],
  );

  const start = useCallback(
    async (baselineBankAccountIds: readonly string[]) => {
      if (!userId) return;
      const guard = useOnboardingBootstrapStore
        .getState()
        .ensureOwnerGuard(userId);
      if (!guard || !isCurrent(guard)) return;
      if (reconciliationRequired) {
        await reconcile();
        return;
      }
      setError(undefined);
      setRecheckMessage(undefined);
      setFailed(false);
      setSelectionRequired(false);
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
          baselineBankAccountIds: [...baselineBankAccountIds],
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
    },
    [initiate, isCurrent, openLink, reconcile, reconciliationRequired, userId],
  );

  const recheck = useCallback(async () => {
    setRecheckMessage(undefined);
    if (reconciliationRequired) {
      await reconcile();
      return;
    }
    const next = await status.recheck();
    if (!next) setRecheckMessage(UNREADABLE);
    if (next === 'CREATED') setRecheckMessage(STILL_PENDING);
  }, [reconcile, reconciliationRequired, status]);
  const reset = useCallback(() => {
    setFailed(false);
    setSelectionRequired(false);
    setError(undefined);
    setRecheckMessage(undefined);
    setDismissed(true);
  }, []);

  return {
    pending:
      initiate.isPending ||
      reconciling ||
      (status.active && !dismissed && !status.unconfirmed && !status.degraded),
    failed,
    selectionRequired,
    unconfirmed: status.unconfirmed && !dismissed,
    degraded: status.degraded && !dismissed,
    degradedMessage: UNREADABLE,
    reconciliationRequired,
    rechecking: status.fetching || reconciling,
    error,
    recheckMessage,
    start,
    recheck,
    reset,
    retryReconciliation: reconcile,
  };
}
