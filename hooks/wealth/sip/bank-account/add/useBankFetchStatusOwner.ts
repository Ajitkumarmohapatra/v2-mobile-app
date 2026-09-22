import { BANK_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import { getErrorStatus } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { useLatestRef } from '@/lib/utils';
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
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type BankFetchOutcome =
  | { kind: 'success'; transactionId: string; bankAccountId: string | null }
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
  const outcomeRef = useLatestRef(onOutcome);
  const settled = useRef(new Set<string>());
  // Transaction ids this hook has already settled, mirrored into state so the
  // polling gate below can read it while rendering.
  const [settledIds, setSettledIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const confirmed = useRef(new Set<string>());
  const failures = useRef(0);
  const missing = useRef(0);
  const rowPendingTransactionId = useRef<string | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [now, setNow] = useState(Date.now);
  const owned = Boolean(
    userId &&
    session.ownerUserId === userId &&
    session.ownerGeneration === generation,
  );
  // `now` is advanced by the expiry effect below, which also runs on mount and
  // whenever the app comes back to the foreground.
  const active = shouldPollBankFetchStatus({
    enabled: enabled && owned,
    hydrated,
    sessionActive: isBankFetchSessionActive(session, now),
    transactionId: session.transactionId,
    settledTransactionId: settledIds.has(session.transactionId ?? '')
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
  const reading = useMemo(
    () =>
      readBankFetchStatusResponse({
        sessionTransactionId: session.transactionId,
        response: query.data,
      }),
    [query.data, session.transactionId],
  );
  const settlement: BankFetchSettlement | undefined = useMemo(() => {
    if (!active || reading.kind !== 'apply') return undefined;
    return resolveBankFetchSettlement(reading.response);
  }, [active, reading]);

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
      setSettledIds(new Set(settled.current));
      store.resetBankFetchSession();
      outcomeRef.current(outcome);
    },
    [outcomeRef, session.transactionId],
  );

  useEffect(() => {
    const transactionId = session.transactionId;
    if (!active || !settlement || !transactionId) return;
    confirmed.current.add(transactionId);
    switch (settlement.kind) {
      case 'pending':
        return;
      case 'row_pending':
        rowPendingTransactionId.current = transactionId;
        return;
      case 'saved':
        settle({
          kind: 'success',
          transactionId,
          bankAccountId: settlement.bankAccountId,
        });
        return;
      case 'saved_unreported':
        settle({ kind: 'success', transactionId, bankAccountId: null });
        return;
      case 'failure':
        settle({
          kind: 'failure',
          status: settlement.status,
          pullSucceeded: false,
        });
        return;
    }
  }, [active, session.transactionId, settle, settlement]);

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
          pullSucceeded: rowPendingTransactionId.current === live.transactionId,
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

  // A poll that is not failing is not degraded; cleared during render so the
  // notice disappears with the same frame that shows a good reading, and a
  // transport failure marks it on the frame that observes the error.
  const pollDegraded =
    active &&
    Boolean(query.error) &&
    classifyBankFetchPollError(getErrorStatus(query.error)) !== 'no_attempt';
  if (degraded !== pollDegraded) setDegraded(pollDegraded);

  useEffect(() => {
    if (!active || !query.error) {
      failures.current = 0;
      missing.current = 0;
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
    status: settlement?.kind,
    unconfirmed: active && session.returnedAt != null,
    degraded: active && degraded,
    recheck,
  };
}
