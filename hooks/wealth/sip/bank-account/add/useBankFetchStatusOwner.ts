import { BANK_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { getErrorStatus } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  canAdoptBankFetchTransaction,
  classifyBankFetchPollError,
  hasBankFetchReturnLapsed,
  noteBankFetchOpened,
  readBankFetchStatusResponse,
  shouldPollBankFetchStatus,
  wasBankFetchOpenedThisRun,
} from '@/lib/wealth/bank-fetch-status';
import {
  isBankFetchSessionActive,
  useWealthBankFetchStore,
} from '@/store/wealth';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

const POLL_INTERVAL_MS = BANK_STATUS_POLL_MS;
const MAX_POLL_FAILURES = 5;
/** Consecutive "no attempt exists" reads before the session is believed gone. */
const MAX_MISSING_ATTEMPT_READS = 2;
/** How often the grace window since the user's return is re-judged. */
const RETURN_TICK_MS = 1000;

export type BankFetchOutcome =
  | { kind: 'success'; transactionId: string }
  | {
      kind: 'failure';
      status: Exclude<BankFetchStatus, 'CREATED' | 'SUCCESS'>;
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
  const adoptTransaction = useWealthBankFetchStore(
    (state) => state.adoptBankFetchTransaction,
  );
  const outcomeRef = useRef(onOutcome);
  /**
   * Every attempt this run has already reached a verdict on.
   *
   * A set rather than the last one: a user who retries twice produces three
   * transactions, and the adoption guard has to recognise *any* of the finished
   * ones as "not newer than what we are following". A single slot forgot the
   * older ones the moment a second attempt settled.
   */
  const settledTransactions = useRef(new Set<string>());
  /** Ids the server has answered with while they were ours. */
  const confirmedTransactions = useRef(new Set<string>());
  const failures = useRef(0);
  /** Consecutive documented "no attempt exists" answers. */
  const missingAttempts = useRef(0);
  /**
   * The status could not be read, repeatedly.
   *
   * Deliberately not an outcome: a read that keeps failing says nothing about
   * the ₹1 request, which may well be sitting approved on the provider's side.
   * Settling it as one used to clear the live session, so the next tap called
   * `initiate` again — a second ₹1 request raised against the user's account
   * because *we* could not reach our own status endpoint.
   */
  const [degraded, setDegraded] = useState(false);

  useEffect(() => {
    outcomeRef.current = onOutcome;
  }, [onOutcome]);

  // Any settled id, not just the most recent one — a retried attempt leaves
  // more than one behind and none of them may be polled again.
  const sessionSettled = Boolean(
    session.transactionId &&
    settledTransactions.current.has(session.transactionId),
  );
  const active = shouldPollBankFetchStatus({
    enabled,
    hydrated,
    sessionActive: isBankFetchSessionActive(session),
    transactionId: session.transactionId,
    settledTransactionId: sessionSettled ? session.transactionId : null,
  });
  const query = useBankFetchStatusQuery({
    enabled: active,
    // A read that keeps failing is not made truer by repeating it every 2.5s.
    // The session stays live and "Check again" still works.
    refetchInterval: active && !degraded ? POLL_INTERVAL_MS : false,
    transactionId: session.transactionId,
  });
  const { refetch } = query;
  const reading = readBankFetchStatusResponse({
    sessionTransactionId: session.transactionId,
    responseTransactionId: query.data?.transactionId,
    status: query.data?.status,
  });
  const status =
    active && reading.kind === 'apply' ? reading.status : undefined;

  // The server answering with our own id proves the read path has caught up
  // with this attempt, which is what makes a *later* change of id credible.
  useEffect(() => {
    if (reading.kind !== 'apply' || !session.transactionId) return;
    confirmedTransactions.current.add(session.transactionId);
  }, [reading.kind, session.transactionId]);

  /**
   * Follow the attempt the server is reporting on — when it really is a newer
   * one.
   *
   * One render behind on purpose: adopting first and reading the status on the
   * next pass keeps `settle` working from a session id that matches the body it
   * is settling, so a completion can never be recorded against the wrong
   * transaction.
   *
   * The guard is what stops the mirror-image mistake. `initiate` hands us a
   * transaction id before the read path is guaranteed to serve it, so the first
   * polls after a retry can answer with the attempt we just replaced — and
   * adopting *that* settles a live ₹1 request with a dead one's verdict, then
   * bills the user a third request to recover. See
   * {@link canAdoptBankFetchTransaction}.
   */
  const adoptId = reading.kind === 'adopt' ? reading.transactionId : null;
  const sessionStartedAt = session.startedAt;
  const sessionTransactionId = session.transactionId;
  useEffect(() => {
    if (!active || !adoptId) return;
    const adoptable = canAdoptBankFetchTransaction({
      candidateTransactionId: adoptId,
      sessionStartedAt,
      sessionConfirmed: Boolean(
        sessionTransactionId &&
        confirmedTransactions.current.has(sessionTransactionId),
      ),
      isSettled: (id) => settledTransactions.current.has(id),
    });
    if (!adoptable) return;
    // Recorded as opened by this run, or the "an attempt this run never opened
    // belongs to a dead process" heuristic below would mark the user as
    // returned the instant we adopt — and show a recovery screen for an attempt
    // they may still be approving.
    noteBankFetchOpened(adoptId);
    adoptTransaction(adoptId);
  }, [
    active,
    adoptId,
    adoptTransaction,
    sessionStartedAt,
    sessionTransactionId,
  ]);

  const settle = useCallback(
    (outcome: BankFetchOutcome) => {
      const transactionId = session.transactionId;
      if (!transactionId || settledTransactions.current.has(transactionId)) {
        return;
      }
      settledTransactions.current.add(transactionId);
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

  /**
   * Failed reads, and only failed reads.
   *
   * A response about another transaction is not a failure — it is the server
   * naming the attempt that superseded ours, handled by the adoption above. A
   * 404 is not one either: it is the documented "no attempt exists", which
   * means the session we are holding refers to nothing and should simply go.
   *
   * Twice, though, before it goes. Clearing the session is what lets the next
   * tap call `initiate`, so a single 404 that did *not* come from that
   * documented answer — a gateway, a rewritten path — spends a second ₹1
   * request of the user's money. Two in a row costs one extra poll and is not
   * something a live attempt produces.
   */
  useEffect(() => {
    if (!active) {
      failures.current = 0;
      missingAttempts.current = 0;
      setDegraded(false);
      return;
    }
    if (!query.error) {
      if (query.data) {
        failures.current = 0;
        missingAttempts.current = 0;
        setDegraded(false);
      }
      return;
    }

    if (
      classifyBankFetchPollError(getErrorStatus(query.error)) === 'no_attempt'
    ) {
      failures.current = 0;
      setDegraded(false);
      missingAttempts.current += 1;
      if (missingAttempts.current >= MAX_MISSING_ATTEMPT_READS) resetSession();
      return;
    }

    missingAttempts.current = 0;
    failures.current += 1;
    logApiError(query.error, {
      api: 'bank/verification/status',
      flow: 'wealth_bank_setup',
      screen: owner,
      action: 'poll_bank_fetch',
      safePayload: {
        transaction_id_present: Boolean(session.transactionId),
        consecutive_failures: failures.current,
      },
    });
    if (failures.current >= MAX_POLL_FAILURES) setDegraded(true);
  }, [
    active,
    owner,
    query.data,
    query.error,
    resetSession,
    session.transactionId,
  ]);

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
    if (!result.data) return undefined;

    failures.current = 0;
    setDegraded(false);
    const live = useWealthBankFetchStore.getState().session;
    const next = readBankFetchStatusResponse({
      sessionTransactionId: live.transactionId,
      responseTransactionId: result.data.transactionId,
      status: result.data.status,
    });
    if (next.kind === 'idle') return undefined;
    if (next.kind === 'apply') {
      if (live.transactionId) {
        confirmedTransactions.current.add(live.transactionId);
      }
      return next.status;
    }

    // The manual check answers for whichever attempt the server is reporting
    // on, so a genuinely superseded session is corrected here too rather than
    // returning "no answer" to a user standing in front of the button. The same
    // guard as the poll applies: a response naming an attempt we already
    // finished is a stale read, not a newer row, and answering with its verdict
    // would end a live attempt on the strength of a dead one.
    if (
      !canAdoptBankFetchTransaction({
        candidateTransactionId: next.transactionId,
        sessionStartedAt: live.startedAt,
        sessionConfirmed: Boolean(
          live.transactionId &&
          confirmedTransactions.current.has(live.transactionId),
        ),
        isSettled: (id) => settledTransactions.current.has(id),
      })
    ) {
      return undefined;
    }
    noteBankFetchOpened(next.transactionId);
    adoptTransaction(next.transactionId);
    return next.status;
  }, [adoptTransaction, refetch]);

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
    /**
     * The attempt is still live; we just cannot read its status. The screen
     * offers a re-check rather than a verdict, and the session is kept so a
     * retry never becomes a second ₹1 request.
     */
    degraded: active && degraded,
    recheck,
  };
}
