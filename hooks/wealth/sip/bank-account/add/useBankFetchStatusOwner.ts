import { useCallback, useEffect, useRef } from 'react';

import { useBankFetchStatusQuery } from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { logApiError } from '@/lib/observability';
import {
  isBankFetchStatusForTransaction,
  shouldPollBankFetchStatus,
} from '@/lib/wealth/bank-fetch-status';
import {
  isBankFetchSessionActive,
  useWealthBankFetchStore,
} from '@/store/wealth';

const POLL_INTERVAL_MS = 2500;
const MAX_POLL_FAILURES = 5;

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

  return {
    active,
    fetching: query.isFetching,
    status,
  };
}
