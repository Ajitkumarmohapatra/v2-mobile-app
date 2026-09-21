import { BANK_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import { getErrorStatus } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  canAdoptBankFetchTransaction,
  classifyBankFetchPollError,
  noteBankFetchOpened,
  readBankFetchStatusResponse,
  resolveBankFetchSettlement,
  shouldPollBankFetchStatus,
  wasBankFetchOpenedThisRun,
  type BankFetchFailureStatus,
  type BankFetchSettlement,
} from '@/lib/wealth/bank-fetch-status';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import {
  isBankFetchSessionActive,
  useWealthBankFetchStore,
} from '@/store/wealth';
import { BANK_FETCH_MAX_SESSION_MS } from '@/store/wealth/wealth.bank-fetch.store';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type BankFetchOutcome =
  /** `bankAccountId` is null when the server does not report the saved row. */
  | { kind: 'success'; transactionId: string; bankAccountId: string | null }
  /**
   * `pullSucceeded`: the ₹1 pull had already read SUCCESS before this failure
   * (the deadline passed while the row was still being saved), so no money is
   * owed back and a retry would debit the user a second time.
   */
  | {
      kind: 'failure';
      status: BankFetchFailureStatus;
      pullSucceeded: boolean;
    };

interface UseBankFetchStatusOwnerOptions {
  enabled: boolean;
  owner: 'bank_add' | 'bank_select';
  onOutcome: (outcome: BankFetchOutcome) => void;
}

/** Only the focused screen owns an attempt, including its persisted deadline. */
export function useBankFetchStatusOwner({
  enabled,
  owner,
  onOutcome,
}: UseBankFetchStatusOwnerOptions) {
  const session = useWealthBankFetchStore((state) => state.session);
  const hydrated = useWealthBankFetchStore((state) => state._hasHydrated);
  const userId = useUserStore((state) => state.user?.id);
  const generation = useOnboardingBootstrapStore(
    (state) => state.ownerGeneration,
  );
  const outcomeRef = useRef(onOutcome);
  outcomeRef.current = onOutcome;
  const settled = useRef(new Set<string>());
  const confirmed = useRef(new Set<string>());
  const failures = useRef(0);
  const missing = useRef(0);
  /** Last settlement kind read for the live attempt; `expire()` consults it. */
  const lastKind = useRef<BankFetchSettlement['kind'] | undefined>(undefined);
  const [degraded, setDegraded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const owned = Boolean(
    userId &&
    session.ownerUserId === userId &&
    session.ownerGeneration === generation,
  );
  const active = shouldPollBankFetchStatus({
    enabled: enabled && owned,
    hydrated,
    sessionActive: isBankFetchSessionActive(session, Math.max(now, Date.now())),
    transactionId: session.transactionId,
    settledTransactionId: settled.current.has(session.transactionId ?? '')
      ? session.transactionId
      : null,
  });
  const query = useBankFetchStatusQuery({
    enabled: active,
    transactionId: session.transactionId,
    refetchInterval: () =>
      active &&
      isBankFetchSessionActive(useWealthBankFetchStore.getState().session)
        ? BANK_STATUS_POLL_MS
        : false,
  });
  const reading = readBankFetchStatusResponse({
    sessionTransactionId: session.transactionId,
    response: query.data,
  });
  const settlement: BankFetchSettlement | undefined =
    active && reading.kind === 'apply'
      ? resolveBankFetchSettlement(reading.response)
      : undefined;
  const settlementKind = settlement?.kind;
  const savedBankAccountId =
    settlement?.kind === 'saved' ? settlement.bankAccountId : undefined;
  const failureStatus =
    settlement?.kind === 'failure' ? settlement.status : undefined;
  // A retry is a new transaction; what the previous one read must not leak
  // into its deadline verdict.
  useEffect(() => {
    lastKind.current = undefined;
  }, [session.transactionId]);
  useEffect(() => {
    if (settlementKind) lastKind.current = settlementKind;
  }, [settlementKind]);

  const settle = useCallback(
    (outcome: BankFetchOutcome) => {
      const store = useWealthBankFetchStore.getState();
      const id = session.transactionId;
      if (!id || settled.current.has(id) || store.session.transactionId !== id)
        return;
      if (store.session.ownerUserId !== useUserStore.getState().user?.id)
        return;
      if (
        store.session.ownerGeneration !==
        useOnboardingBootstrapStore.getState().ownerGeneration
      )
        return;
      settled.current.add(id);
      store.resetBankFetchSession();
      outcomeRef.current(outcome);
    },
    [session.transactionId],
  );

  useEffect(() => {
    if (!active || !settlementKind || !session.transactionId) return;
    confirmed.current.add(session.transactionId);
    // `row_pending` keeps polling: the ₹1 pull is done but the account it
    // fetched has not been saved yet, and the id arrives on a later read.
    if (settlementKind === 'pending' || settlementKind === 'row_pending')
      return;
    if (settlementKind === 'saved' && savedBankAccountId) {
      settle({
        kind: 'success',
        transactionId: session.transactionId,
        bankAccountId: savedBankAccountId,
      });
      return;
    }
    // An older server never says which row it saved; the list is re-read instead.
    if (settlementKind === 'saved_unknown') {
      settle({
        kind: 'success',
        transactionId: session.transactionId,
        bankAccountId: null,
      });
      return;
    }
    if (failureStatus)
      settle({ kind: 'failure', status: failureStatus, pullSucceeded: false });
  }, [
    active,
    failureStatus,
    savedBankAccountId,
    session.transactionId,
    settle,
    settlementKind,
  ]);

  // A retry's first reads may still describe the old transaction.
  const adoptId = reading.kind === 'adopt' ? reading.transactionId : null;
  useEffect(() => {
    if (!active || !adoptId) return;
    if (
      !canAdoptBankFetchTransaction({
        candidateTransactionId: adoptId,
        sessionStartedAt: session.startedAt,
        sessionConfirmed: confirmed.current.has(session.transactionId ?? ''),
        isSettled: (id) => settled.current.has(id),
      })
    )
      return;
    noteBankFetchOpened(adoptId);
    useWealthBankFetchStore.getState().adoptBankFetchTransaction(adoptId);
  }, [active, adoptId, session.startedAt, session.transactionId]);

  useEffect(() => {
    if (!enabled || !hydrated || !owned || !session.transactionId) return;
    const expire = () => {
      setNow(Date.now());
      const live = useWealthBankFetchStore.getState().session;
      if (live.transactionId !== session.transactionId) return;
      if (!isBankFetchSessionActive(live))
        settle({
          kind: 'failure',
          status: 'EXPIRED',
          pullSucceeded: lastKind.current === 'row_pending',
        });
    };
    expire();
    const providerExpiry = Date.parse(session.expiresAt ?? '');
    const deadline = Math.min(
      (session.startedAt ?? 0) + BANK_FETCH_MAX_SESSION_MS,
      Number.isFinite(providerExpiry) ? providerExpiry : Infinity,
    );
    const timer = setTimeout(expire, Math.max(0, deadline - Date.now()));
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      expire();
      useWealthBankFetchStore.getState().markBankFetchReturned();
    });
    if (!wasBankFetchOpenedThisRun(session.transactionId)) {
      useWealthBankFetchStore.getState().markBankFetchReturned();
    }
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [
    enabled,
    hydrated,
    owned,
    session.expiresAt,
    session.startedAt,
    session.transactionId,
    settle,
  ]);

  useEffect(() => {
    if (!active || !query.error) {
      failures.current = 0;
      missing.current = 0;
      setDegraded(false);
      return;
    }
    if (
      classifyBankFetchPollError(getErrorStatus(query.error)) === 'no_attempt'
    ) {
      missing.current += 1;
      if (missing.current >= 2)
        settle({ kind: 'failure', status: 'ERROR', pullSucceeded: false });
      return;
    }
    missing.current = 0;
    failures.current += 1;
    setDegraded(true);
    logApiError(query.error, {
      api: 'bank/verification/status',
      flow: 'wealth_bank_setup',
      screen: owner,
      action: 'poll_bank_fetch',
      safePayload: { consecutive_failures: failures.current },
    });
  }, [active, owner, query.error, query.errorUpdatedAt, settle]);

  const recheck = useCallback(async (): Promise<
    BankFetchSettlement | undefined
  > => {
    const live = useWealthBankFetchStore.getState().session;
    if (!active || !isBankFetchSessionActive(live)) return undefined;
    const result = await query.refetch({ cancelRefetch: false });
    if (!result.isSuccess) return undefined;
    if (
      useWealthBankFetchStore.getState().session.transactionId !==
      live.transactionId
    )
      return undefined;
    const next = readBankFetchStatusResponse({
      sessionTransactionId: live.transactionId,
      response: result.data,
    });
    return next.kind === 'apply'
      ? resolveBankFetchSettlement(next.response)
      : undefined;
  }, [active, query]);

  return {
    active,
    fetching: query.isFetching,
    status: settlementKind,
    unconfirmed: active && session.returnedAt != null,
    degraded: active && degraded,
    recheck,
  };
}
