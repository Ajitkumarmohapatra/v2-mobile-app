import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  useBankFetchStatusQuery,
  useGetBankAccountVerificationStatusQuery,
  useGetUserBankAccountsQuery,
} from '@/api/queries/user/useUsersQueries';
import { useUpsertInvestmentOrderMutation } from '@/api/queries/wealth/useWealthQueries';
import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import {
  isBankFetchCompletionFresh,
  isBankFetchSessionActive,
  useInvestmentOrderFlowStore,
  useWealthBankFetchStore,
} from '@/store/wealth';

const FLOW = 'wealth_bank_setup';
/** Give up reading verification status after this many consecutive failures. */
const MAX_VERIFICATION_POLL_FAILURES = 5;
/** Longest backend `remarks` we will surface verbatim. */
const MAX_REMARKS_LENGTH = 160;
/** How long to wait for the asynchronously-created bank row before giving up. */
const SETTLE_WINDOW_MS = 10_000;
const SETTLE_POLL_MS = 2_000;

const SELECT_FAILED_COPY = "We couldn't select this account. Please retry.";
const SETUP_SETTLING_COPY =
  'Your in-progress investment is still loading. Please try again in a moment.';
const VERIFICATION_UNREADABLE_COPY =
  "We couldn't check this account's verification status. Tap the account to try again.";

export function useBankAccounts({
  investmentOrderId,
  order,
  orderLoading,
  orderError,
  retryOrder,
}: {
  investmentOrderId: string;
  order?: InvestmentOrderDetailsResponse;
  orderLoading: boolean;
  orderError: boolean;
  retryOrder: () => Promise<unknown>;
}) {
  const userId = useUserStore((s) => s.user?.id);
  const patchDraft = useInvestmentOrderFlowStore((s) => s.patchDraft);
  const accountsQuery = useGetUserBankAccountsQuery(userId);
  const bankFetchSession = useWealthBankFetchStore((s) => s.session);
  const bankFetchHydrated = useWealthBankFetchStore((s) => s._hasHydrated);
  const bankFetchActive =
    bankFetchHydrated && isBankFetchSessionActive(bankFetchSession);

  const bankFetchStatus = useBankFetchStatusQuery({
    enabled: Boolean(userId) && bankFetchActive,
    refetchInterval: bankFetchActive ? 2500 : false,
  });
  const upsert = useUpsertInvestmentOrderMutation();
  const [selectedId, setSelectedIdState] = useState('');
  const [actionError, setActionError] = useState<string>();
  const selected = accountsQuery.data?.find((a) => a.id === selectedId);

  const [verificationTerminal, setVerificationTerminal] = useState<
    'VERIFIED' | 'FAILED' | null
  >(null);
  const [verificationUnreadable, setVerificationUnreadable] = useState(false);
  const verificationPollFailures = useRef(0);

  const setSelectedId = useCallback((id: string) => {
    verificationPollFailures.current = 0;
    setVerificationUnreadable(false);
    setVerificationTerminal(null);
    setActionError(undefined);
    setSelectedIdState(id);
  }, []);

  useEffect(() => {
    setVerificationTerminal(null);
    setVerificationUnreadable(false);
    verificationPollFailures.current = 0;
  }, [selectedId]);

  const verificationSettled = Boolean(
    verificationTerminal || verificationUnreadable,
  );

  const verification = useGetBankAccountVerificationStatusQuery(
    selected?.isVerified ? undefined : selectedId,
    {
      enabled: Boolean(
        selectedId && !selected?.isVerified && !verificationSettled,
      ),
      refetchInterval: verificationSettled ? false : 2500,
    },
  );

  useEffect(() => {
    const status = verification.data?.status;
    if (status === 'VERIFIED' || status === 'FAILED') {
      setVerificationTerminal(status);
    }
  }, [verification.data?.status]);

  // Without a bound, a status endpoint that keeps failing leaves the CTA stuck
  // on "Verification in progress" forever while re-polling every 2.5s.
  useEffect(() => {
    if (!verification.error) {
      if (verification.data) verificationPollFailures.current = 0;
      return;
    }

    logApiError(verification.error, {
      api: 'users/bank-accounts/:id/verification-status',
      flow: FLOW,
      screen: 'bank_accounts',
      action: 'poll_bank_verification',
      safePayload: {
        bank_id_present: Boolean(selectedId),
        consecutive_failures: verificationPollFailures.current + 1,
      },
    });

    verificationPollFailures.current += 1;
    if (verificationPollFailures.current >= MAX_VERIFICATION_POLL_FAILURES) {
      setVerificationUnreadable(true);
    }
  }, [selectedId, verification.data, verification.error]);

  useEffect(() => {
    const accounts = accountsQuery.data ?? [];
    if (accounts.length && !accounts.some((a) => a.id === selectedId)) {
      setSelectedId(accounts[0].id);
    }
  }, [accountsQuery.data, selectedId, setSelectedId]);

  useEffect(() => {
    if (accountsQuery.error) {
      logApiError(accountsQuery.error, {
        api: 'users/:id/bank-accounts',
        flow: 'wealth_bank_setup',
        screen: 'bank_accounts',
        action: 'list_banks',
        safePayload: {},
      });
    }
  }, [accountsQuery.error]);

  useEffect(() => {
    if (bankFetchStatus.data?.status === 'SUCCESS') {
      void accountsQuery.refetch();
    }
    // Refetch function is stable; only transition to SUCCESS should trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bankFetchStatus.data?.status]);

  // ── Settling window after a successful ₹1 fetch ──────────────────────────
  // The bank row is written asynchronously, so arriving here with an empty list
  // does not mean the user has no account — it usually means the row has not
  // landed yet. Re-poll the account list for a short window before saying so,
  // otherwise a successful verification ends on "No linked bank account" and
  // the user is pushed straight back into the fetch flow.
  const completion = useWealthBankFetchStore((s) => s.lastCompletion);
  const clearCompletion = useWealthBankFetchStore(
    (s) => s.clearBankFetchCompletion,
  );

  const [settleExpired, setSettleExpired] = useState(false);
  const hasAccounts = (accountsQuery.data?.length ?? 0) > 0;

  const awaitingRow =
    bankFetchHydrated &&
    isBankFetchCompletionFresh(completion) &&
    !hasAccounts &&
    !settleExpired;

  // The row arrived (or the user already had one) — the completion has served
  // its purpose and must not gate a later visit.
  useEffect(() => {
    if (hasAccounts && completion.completedAt) {
      clearCompletion();
      setSettleExpired(false);
    }
  }, [clearCompletion, completion.completedAt, hasAccounts]);

  useEffect(() => {
    if (!awaitingRow) return;
    const poll = setInterval(
      () => void accountsQuery.refetch(),
      SETTLE_POLL_MS,
    );
    const stop = setTimeout(() => setSettleExpired(true), SETTLE_WINDOW_MS);
    return () => {
      clearInterval(poll);
      clearTimeout(stop);
    };
    // `refetch` is stable; re-running on every query state change would reset
    // the window and poll forever.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [awaitingRow]);

  // Window elapsed with still no row: the verification reported success but the
  // account never materialised, which is a real failure the user must see.
  const settleFailed =
    settleExpired && !hasAccounts && Boolean(completion.completedAt);

  /**
   * Re-arm the settling window and read the list again.
   *
   * Deliberately does NOT start a new fetch: the ₹1 attempt already reported
   * SUCCESS, and `initiate` both fetches and verifies, so re-running it would
   * raise a second ₹1 request for an account the server is already creating.
   */
  const retryFetch = useCallback(() => {
    setSettleExpired(false);
    void accountsQuery.refetch();
    // `refetch` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isVerified = Boolean(
    selected?.isVerified ||
    verificationTerminal === 'VERIFIED' ||
    verification.data?.status === 'VERIFIED',
  );

  const verificationFailed = verificationTerminal === 'FAILED';

  // A rejected bank account is a genuine domain error, so the backend's own
  // `remarks` is the most useful thing we can show. It is still untrusted text:
  // only a short, single-line reason is passed through, never a stack trace or
  // a wall of internal detail.
  const remarks = verification.data?.remarks?.trim();
  const usableRemarks =
    remarks && remarks.length > 0 && remarks.length <= MAX_REMARKS_LENGTH
      ? remarks.replace(/\s+/g, ' ')
      : undefined;

  const verificationMessage = verificationFailed
    ? (usableRemarks ??
      "We couldn't verify this account. Try another bank account.")
    : verificationUnreadable
      ? VERIFICATION_UNREADABLE_COPY
      : undefined;
  const accounts = useMemo(
    () =>
      (accountsQuery.data ?? []).map((a) => ({
        ...a,
        isVerified: a.id === selectedId ? isVerified : a.isVerified,
      })),
    [accountsQuery.data, isVerified, selectedId],
  );

  const runSelectForOrder = useCallback(async () => {
    if (!selectedId) return false;

    if (orderLoading) {
      setActionError(SETUP_SETTLING_COPY);
      return false;
    }
    if (!order) {
      setActionError(
        orderError
          ? "We couldn't load this investment. Check your connection and try again."
          : SETUP_SETTLING_COPY,
      );
      if (orderError) await retryOrder();
      return false;
    }

    const orderId = order.investmentOrderId.trim() || investmentOrderId.trim();
    const fundId = order.fundId?.trim();
    if (!orderId || !fundId) {
      setActionError(
        "We couldn't load the fund for this investment. Please go back and retry.",
      );
      return false;
    }
    setActionError(undefined);
    try {
      const response = await upsert.mutateAsync({
        investmentOrderId: orderId,
        fundId,
        bankId: selectedId,
      });
      patchDraft({
        investmentOrderId: response.investmentOrderId?.trim() || orderId,
        bankId: response.bankId?.trim() || selectedId,
        fundId: response.fundId?.trim() || fundId,
      });
      return true;
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'bank_accounts',
        action: 'link_bank',
        safePayload: {
          investment_order_id: orderId,
          bank_id_present: true,
        },
      });
      setActionError(
        errorCopy(cause, {
          api: 'wealth/investment-order',
          fallback: SELECT_FAILED_COPY,
        }),
      );
      return false;
    }
  }, [
    investmentOrderId,
    order,
    orderError,
    orderLoading,
    patchDraft,
    retryOrder,
    selectedId,
    upsert,
  ]);

  // Ref latch, not `isPending`: React Query flips that on a re-render, so a
  // double tap could otherwise fire two investment-order upserts.
  const guardedSelect = useSubmitGuard(runSelectForOrder);

  /** Resolves false when the selection did not go through, including a drop. */
  const selectForOrder = useCallback(async (): Promise<boolean> => {
    try {
      return (await guardedSelect()) ?? false;
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'bank_accounts',
        action: 'link_bank',
        safePayload: { unexpected: true },
      });
      setActionError(SELECT_FAILED_COPY);
      return false;
    }
  }, [guardedSelect]);

  return {
    accounts,
    selectedId,
    setSelectedId,
    selected,
    isVerified,
    /** Terminal FAILED from the verification poll — the user must pick another. */
    verificationFailed,
    /** Status could not be read at all. Not the same as a failed verification. */
    verificationUnreadable,
    /**
     * Backend `remarks` explaining the failure. Kept out of `error` on purpose:
     * the account list must stay on screen so the user can pick another bank.
     */
    verificationMessage,
    /** Failure of the *selection*, shown beside the CTA — never replaces the list. */
    actionError,
    loading: accountsQuery.isLoading,
    fetching: accountsQuery.isFetching,
    /** Failure of the *list* itself. Only this may take over the screen. */
    error: accountsQuery.isError
      ? "We couldn't load your bank accounts."
      : undefined,
    // Suppress "no accounts" only while a fetch is genuinely still running —
    // gating on the cached status alone left the screen stuck on a spinner
    // forever when a user abandoned the UPI payment.
    empty:
      !accountsQuery.isLoading &&
      accounts.length === 0 &&
      !awaitingRow &&
      !settleFailed &&
      !(bankFetchActive && bankFetchStatus.data?.status === 'CREATED'),
    /** Waiting for the row a successful ₹1 fetch is about to create. */
    awaitingRow,
    /** The fetch reported success but no account ever appeared. */
    settleFailed,
    /** Dismiss the failed settle so the user can start a fresh fetch. */
    retryFetch,
    actionLoading:
      upsert.isPending ||
      orderLoading ||
      verification.isFetching ||
      (bankFetchActive && bankFetchStatus.data?.status === 'CREATED'),
    retry: accountsQuery.refetch,
    selectForOrder,
  };
}
