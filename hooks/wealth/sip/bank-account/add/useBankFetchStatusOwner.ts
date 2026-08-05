import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

import { BANK_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { logApiError } from '@/lib/observability';
import {
  hasBankFetchReturnLapsed,
  isBankFetchStatusForTransaction,
  shouldPollBankFetchStatus,
  wasBankFetchOpenedThisRun,
} from '@/lib/wealth/bank-fetch-status';
import {
  isBankFetchSessionActive,
  useWealthBankFetchStore,
} from '@/store/wealth';

const POLL_INTERVAL_MS = BANK_STATUS_POLL_MS;
const MAX_POLL_FAILURES = 5;
/** How often the grace window since the user's return is re-judged. */
const RETURN_TICK_MS = 1000;

export type BankFetchOutcome =
  | { kind: 'success'; transactionId: string }
  | {
      kind: 'failure';
      status: Exclude<BankFetchStatus, 'CREATED' | 'SUCCESS'> | 'UNREADABLE';
    };

interface UseBankFetchStatusOwnerOptions {
  enabled: boolean;
  owner: 'bank_add' | 'bank_select';
  onOutcome: (outcome: BankFetchOutcome) => void;
}

/**
 * The one status owner for a persisted bank-fetch attempt.
 *
 * Both bank screens use this hook, but only the focused screen enables it. A
 * terminal result is applied once, clears the session, and therefore disables
 * the query before another interval can run.
 */
export function useBankFetchStatusOwner({
  enabled,
  owner,
  onOutcome,
}: UseBankFetchStatusOwnerOptions) {
  const session = useWealthBankFetchStore((state) => state.session);
  const hydrated = useWealthBankFetchStore((state) => state._hasHydrated);
  const resetSession = useWealthBankFetchStore(
    (state) => state.resetBankFetchSession,
  );
  const markCompleted = useWealthBankFetchStore(
    (state) => state.markBankFetchCompleted,
  );
  const markReturned = useWealthBankFetchStore(
    (state) => state.markBankFetchReturned,
  );
  const outcomeRef = useRef(onOutcome);
  const settledTransaction = useRef<string | null>(null);
  const failures = useRef(0);

  useEffect(() => {
    outcomeRef.current = onOutcome;
  }, [onOutcome]);

  const active = shouldPollBankFetchStatus({
    enabled,
    hydrated,
    sessionActive: isBankFetchSessionActive(session),
    transactionId: session.transactionId,
    settledTransactionId: settledTransaction.current,
  });
  const query = useBankFetchStatusQuery({
    enabled: active,
    refetchInterval: active ? POLL_INTERVAL_MS : false,
    transactionId: session.transactionId,
  });
  const { refetch } = query;
  const status =
    active &&
    isBankFetchStatusForTransaction(
      session.transactionId,
      query.data?.transactionId,
    )
      ? query.data?.status
      : undefined;

  const settle = useCallback(
    (outcome: BankFetchOutcome) => {
      const transactionId = session.transactionId;
      if (!transactionId || settledTransaction.current === transactionId) {
        return;
      }
      settledTransaction.current = transactionId;
      failures.current = 0;
      if (outcome.kind === 'success') markCompleted(transactionId);
      resetSession();
      outcomeRef.current(outcome);
    },
    [markCompleted, resetSession, session.transactionId],
  );

  useEffect(() => {
    if (!enabled || !hydrated || !session.transactionId) return;
    if (!isBankFetchSessionActive(session)) {
      settle({ kind: 'failure', status: 'EXPIRED' });
    }
  }, [enabled, hydrated, session, settle]);

  useEffect(() => {
    if (!status || status === 'CREATED') return;
    if (status === 'SUCCESS') {
      settle({
        kind: 'success',
        transactionId: session.transactionId ?? '',
      });
      return;
    }
    settle({ kind: 'failure', status });
  }, [session.transactionId, settle, status]);

  useEffect(() => {
    if (!active) {
      failures.current = 0;
      return;
    }
    const responseMismatched = Boolean(
      query.data && query.data.transactionId !== session.transactionId,
    );
    if (!query.error && !responseMismatched) {
      if (query.data) failures.current = 0;
      return;
    }

    failures.current += 1;
    logApiError(query.error ?? new Error('bank fetch transaction mismatch'), {
      api: 'bank/verification/status',
      flow: 'wealth_bank_setup',
      screen: owner,
      action: 'poll_bank_fetch',
      safePayload: {
        transaction_id_present: Boolean(session.transactionId),
        consecutive_failures: failures.current,
      },
    });
    if (failures.current >= MAX_POLL_FAILURES) {
      settle({ kind: 'failure', status: 'UNREADABLE' });
    }
  }, [active, owner, query.data, query.error, session.transactionId, settle]);

  /**
   * The user is back in the app with the attempt still unresolved.
   *
   * The ₹1 request is approved in a *different* app, so returning here is the
   * only observable moment in an abandoned attempt — the provider reports
   * nothing at all, and `expiresAt` is a quarter of an hour away. On Android
   * `openBrowserAsync` resolves as soon as the tab opens rather than when it
   * closes, so this listener, not that promise, is what has to notice.
   */
  const appState = useRef<AppStateStatus>(AppState.currentState);
  useEffect(() => {
    if (!enabled) return;
    const subscription = AppState.addEventListener('change', (nextState) => {
      const previousState = appState.current;
      appState.current = nextState;
      if (nextState !== 'active') return;
      if (previousState !== 'background' && previousState !== 'inactive') {
        return;
      }
      const live = useWealthBankFetchStore.getState().session;
      if (!isBankFetchSessionActive(live)) return;
      markReturned();
    });
    return () => subscription.remove();
  }, [enabled, markReturned]);

  // Same conclusion, reached without an AppState transition: an attempt this
  // run never opened belongs to a process that has since been replaced, so the
  // user is back from it however they got here.
  useEffect(() => {
    if (!enabled || !hydrated) return;
    const live = useWealthBankFetchStore.getState().session;
    if (!isBankFetchSessionActive(live) || live.returnedAt != null) return;
    if (wasBankFetchOpenedThisRun(live.transactionId)) return;
    markReturned();
  }, [enabled, hydrated, markReturned, session.transactionId]);

  // Re-judged on a timer rather than with a one-shot timeout so an app that was
  // backgrounded across the whole window still notices the moment it comes back.
  const [returnLapsed, setReturnLapsed] = useState(false);
  const returnedAt = session.returnedAt;
  useEffect(() => {
    if (!active || returnedAt == null) {
      setReturnLapsed(false);
      return;
    }
    if (hasBankFetchReturnLapsed(returnedAt)) {
      setReturnLapsed(true);
      return;
    }
    setReturnLapsed(false);
    const timer = setInterval(() => {
      if (hasBankFetchReturnLapsed(returnedAt)) setReturnLapsed(true);
    }, RETURN_TICK_MS);
    return () => clearInterval(timer);
  }, [active, returnedAt]);

  /** Read the status now, on the user's word that they already approved it. */
  const recheck = useCallback(async () => {
    const result = await refetch();
    return isBankFetchStatusForTransaction(
      useWealthBankFetchStore.getState().session.transactionId,
      result.data?.transactionId,
    )
      ? result.data?.status
      : undefined;
  }, [refetch]);

  return {
    active,
    fetching: query.isFetching,
    status,
    /**
     * The user came back without approving, and waiting has stopped being a
     * plan. Polling deliberately continues — a late approval still resolves —
     * but the screen must stop presenting this as progress.
     */
    unconfirmed: active && returnLapsed && status !== 'SUCCESS',
    recheck,
  };
}
