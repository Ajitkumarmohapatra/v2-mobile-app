import { BANK_STATUS_POLL_MS } from '@/api/poll-intervals';
import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { getErrorStatus } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  canAdoptBankFetchTransaction,
  classifyBankFetchPollError,
  noteBankFetchOpened,
  readBankFetchStatusResponse,
  shouldPollBankFetchStatus,
  wasBankFetchOpenedThisRun,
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
    responseTransactionId: query.data?.transactionId,
    status: query.data?.status,
  });
  const status =
    active && reading.kind === 'apply' ? reading.status : undefined;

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
      if (outcome.kind === 'success') store.markBankFetchCompleted(id);
      store.resetBankFetchSession();
      outcomeRef.current(outcome);
    },
    [session.transactionId],
  );

  useEffect(() => {
    if (!active || !status || !session.transactionId) return;
    confirmed.current.add(session.transactionId);
    if (status === 'CREATED') return;
    if (status === 'SUCCESS') {
      settle({ kind: 'success', transactionId: session.transactionId });
      return;
    }
    settle({ kind: 'failure', status });
  }, [active, session.transactionId, settle, status]);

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
        settle({ kind: 'failure', status: 'EXPIRED' });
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
      if (missing.current >= 2) settle({ kind: 'failure', status: 'ERROR' });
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

  const recheck = useCallback(async () => {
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
      responseTransactionId: result.data?.transactionId,
      status: result.data?.status,
    });
    return next.kind === 'apply' ? next.status : undefined;
  }, [active, query]);

  return {
    active,
    fetching: query.isFetching,
    status,
    unconfirmed: active && session.returnedAt != null,
    degraded: active && degraded,
    recheck,
  };
}
