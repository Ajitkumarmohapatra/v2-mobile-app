import { useCallback, useEffect, useRef, useState } from 'react';

import * as WebBrowser from 'expo-web-browser';

import {
  useBankFetchStatusQuery,
  useInitiateBankFetchMutation,
} from '@/api/queries/user/useUsersQueries';
import type { BankFetchStatus } from '@/api/types/user.types';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import {
  isBankFetchSessionActive,
  useWealthBankFetchStore,
} from '@/store/wealth';

const FLOW = 'wealth_bank_setup';
const POLL_INTERVAL_MS = 2500;
/** Give up reading the status after this many consecutive poll failures. */
const MAX_POLL_FAILURES = 5;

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

export interface UseBankFetch {
  /** True from initiate until the attempt reaches a terminal state. */
  pending: boolean;
  /** Terminal failure copy; undefined while pending or on success. */
  error: string | undefined;
  start: () => Promise<void>;
  reset: () => void;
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
  const session = useWealthBankFetchStore((s) => s.session);
  const hydrated = useWealthBankFetchStore((s) => s._hasHydrated);
  const setSession = useWealthBankFetchStore((s) => s.setBankFetchSession);
  const resetSession = useWealthBankFetchStore((s) => s.resetBankFetchSession);
  const markCompleted = useWealthBankFetchStore(
    (s) => s.markBankFetchCompleted,
  );

  const initiate = useInitiateBankFetchMutation();
  const [error, setError] = useState<string | undefined>();

  const active = hydrated && isBankFetchSessionActive(session);
  const statusQuery = useBankFetchStatusQuery({
    enabled: active,
    refetchInterval: active ? POLL_INTERVAL_MS : false,
  });

  // Only trust a status that belongs to the attempt we started — react-query
  // keeps the previous result cached, which would otherwise resurface an old
  // FAILURE the moment a retry begins.
  const status: BankFetchStatus | undefined =
    active && statusQuery.data?.transactionId === session.transactionId
      ? statusQuery.data.status
      : undefined;

  const finish = useCallback(
    (message?: string) => {
      resetSession();
      if (message) setError(message);
    },
    [resetSession],
  );

  useEffect(() => {
    if (!status) return;
    if (status === 'CREATED') return;

    if (status === 'SUCCESS') {
      // The bank row is created asynchronously by the RPD_SUCCEEDED listener,
      // so the account list can still be empty on the next screen. Record the
      // completed attempt before clearing the session, so that screen knows to
      // wait for the row instead of reporting "no linked bank account".
      markCompleted(session.transactionId);
      finish();
      onSuccess();
      return;
    }
    finish(FAILURE_COPY[status]);
  }, [finish, markCompleted, onSuccess, session.transactionId, status]);

  // The provider can leave an attempt CREATED past its window; without this the
  // poll would run forever.
  useEffect(() => {
    if (!hydrated) return;
    if (session.transactionId && !isBankFetchSessionActive(session)) {
      finish(FAILURE_COPY.EXPIRED);
    }
  }, [finish, hydrated, session]);

  // Consecutive poll failures. The session expiry already bounds the wait, but
  // that can be minutes away — without this the user watches a spinner that has
  // no way of ever resolving, because the status can no longer be read.
  const pollFailures = useRef(0);

  useEffect(() => {
    if (!active) {
      pollFailures.current = 0;
      return;
    }
    if (!statusQuery.error) {
      if (statusQuery.data) pollFailures.current = 0;
      return;
    }

    logApiError(statusQuery.error, {
      api: 'bank/verification/status',
      flow: FLOW,
      screen: 'bank_add',
      action: 'poll_bank_fetch',
      safePayload: {
        transaction_id_present: Boolean(session.transactionId),
        consecutive_failures: pollFailures.current + 1,
      },
    });

    pollFailures.current += 1;
    if (pollFailures.current >= MAX_POLL_FAILURES) {
      finish(FAILURE_COPY.ERROR);
    }
  }, [
    active,
    finish,
    session.transactionId,
    statusQuery.data,
    statusQuery.error,
  ]);

  const start = useCallback(async () => {
    setError(undefined);
    resetSession();
    try {
      const result = await initiate.mutateAsync();
      if (!result.verificationLink) {
        throw new Error('Bank verification link was not returned');
      }

      setSession({
        transactionId: result.transactionId,
        expiresAt: result.expiresAt,
      });

      // Dismissing the browser proves nothing — the poll above decides.
      await WebBrowser.openBrowserAsync(result.verificationLink);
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
    }
  }, [initiate, resetSession, setSession]);

  const reset = useCallback(() => {
    setError(undefined);
    resetSession();
  }, [resetSession]);

  return {
    pending: initiate.isPending || (active && status !== 'SUCCESS'),
    error,
    start,
    reset,
  };
}
