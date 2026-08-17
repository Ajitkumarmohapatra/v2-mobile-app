import { BANK_ROW_WATCH_MS, USERS_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  useBankVerificationStatuses,
  useGetUserBankAccountsQuery,
} from '@/api/queries/user/useUsersQueries';
import {
  useTriggerWealthPreVerificationMutation,
  useUpsertInvestmentOrderMutation,
} from '@/api/queries/wealth/useWealthQueries';
import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import {
  useBankFetchStatusOwner,
  type BankFetchOutcome,
} from '@/hooks/wealth/sip/bank-account/add/useBankFetchStatusOwner';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import {
  bankVerificationUiState,
  canEditBankAccount,
  sanitizeVerificationRemarks,
  type BankVerificationUiState,
} from '@/lib/wealth/bank-verification-status';
import { useUserStore } from '@/store/user';
import {
  isBankFetchCompletionFresh,
  useInvestmentOrderFlowStore,
  useWealthBankFetchStore,
} from '@/store/wealth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const FLOW = 'wealth_bank_setup';
/**
 * How long to wait for the asynchronously-created bank row before giving up,
 * and how often to look.
 *
 * The cadence is a server budget, not a UX choice: this list lives on
 * `UsersController`, capped at 5 requests a minute. Polling it every 2s spent
 * the whole minute's allowance in ten seconds and earned a 429 with a
 * minute-long `Retry-After` — so a *successful* ₹1 verification ended on
 * "Couldn't load your bank accounts". Slower, over a longer window, reads the
 * same row without ever tripping the limit. See `api/poll-intervals.ts`.
 */
const SETTLE_WINDOW_MS = 20_000;
const SETTLE_POLL_MS = 5_000;
const VERIFICATION_POLL_MS = USERS_STATUS_POLL_MS;
/**
 * How long a `PENDING` verification may run before the screen stops waiting.
 *
 * The FP readiness run normally resolves in seconds. Without a bound the CTA
 * stays disabled on "Verification in progress" with nothing for the user to do.
 */
const VERIFICATION_WAIT_MS = 60_000;

const SELECT_FAILED_COPY = "We couldn't select this account. Please retry.";
const SETUP_SETTLING_COPY =
  'Your in-progress investment is still loading. Please try again in a moment.';
const VERIFICATION_UNREADABLE_COPY =
  "We couldn't check this account's verification status. Tap the account to try again.";
const VERIFICATION_STALLED_COPY =
  'Verification is taking longer than usual. Tap check again, or select another bank account.';
const VERIFICATION_UNAVAILABLE_COPY =
  "We couldn't start verification for this account. Select your most recently added account, or add a new one.";
const VERIFICATION_FAILED_COPY =
  "We couldn't verify this account. Edit its details, or select another bank account.";
const BANK_LOCKED_COPY =
  'AutoPay is already set up with a different bank for this SIP, so the bank cannot be changed. Continue with the linked account.';
/** Core-server refused the move while an authorisation is still in flight. */
const BANK_CHANGE_REJECTED_COPY =
  "This SIP's AutoPay request is still with the bank, so the account can't be moved yet. Continue with the linked account to finish AutoPay, or start a new SIP to use a different one.";

export function useBankAccounts({
  investmentOrderId,
  order,
  orderLoading,
  orderError,
  retryOrder,
  mandateLocked = false,
  screenFocused,
}: {
  investmentOrderId: string;
  order?: InvestmentOrderDetailsResponse;
  orderLoading: boolean;
  orderError: boolean;
  retryOrder: () => Promise<unknown>;
  /**
   * A mandate already exists for this order. Core-server refuses to move an
   * order's bank once one does (`assertBankCanBeChanged`), so the account it
   * was created for is the only one that can go forward.
   */
  mandateLocked?: boolean;
  /** Only the visible bank screen may own background polling. */
  screenFocused: boolean;
}) {
  const userId = useUserStore((s) => s.user?.id);
  const patchDraft = useInvestmentOrderFlowStore((s) => s.patchDraft);
  /**
   * Watch the list itself while a ₹1 attempt is unresolved.
   *
   * `bank/verification/status` is not the only way that check finishes —
   * core-server's RPD listener writes the bank row independently — and it is
   * the less reliable of the two: it reports on the newest attempt for the
   * user, so it can lag, fail, or answer about a different transaction while
   * the account already exists. The row appearing is proof; nothing else has to
   * agree with it. Set below, once the status owner has said there is an
   * attempt to wait for.
   */
  const [watchingBankRow, setWatchingBankRow] = useState(false);
  const accountsQuery = useGetUserBankAccountsQuery(userId, {
    refetchInterval: watchingBankRow ? BANK_ROW_WATCH_MS : false,
  });
  const accountsUnavailable = isQueryUnavailable(accountsQuery);
  const bankFetchHydrated = useWealthBankFetchStore((s) => s._hasHydrated);
  const upsert = useUpsertInvestmentOrderMutation();
  const preVerification = useTriggerWealthPreVerificationMutation();
  const [selectedId, setSelectedIdState] = useState('');
  const [actionError, setActionError] = useState<string>();

  const lockedBankId = mandateLocked ? (order?.bankId?.trim() ?? '') : '';

  // ── Verification status for every account, not only the selected one ─────
  // A card that cannot distinguish "still checking" from "rejected" is how a
  // failed account ends up silently pre-selected with a disabled CTA.
  const rawAccounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );

  const unverifiedIds = useMemo(
    () => rawAccounts.filter((a) => !a.isVerified).map((a) => a.id),
    [rawAccounts],
  );

  /** The account core-server pre-verifies: `bankAccounts[0]`, newest first. */
  const primaryAccountId = rawAccounts[0]?.id ?? '';

  const [verificationStalled, setVerificationStalled] = useState(false);
  const [verificationUnavailable, setVerificationUnavailable] = useState(false);
  const waitStartedAt = useRef<number | null>(null);
  /** Accounts we have already asked core-server to verify, this mount. */
  const preVerificationRequested = useRef<Set<string>>(new Set());

  const statuses = useBankVerificationStatuses(unverifiedIds, {
    refetchInterval: VERIFICATION_POLL_MS,
    pollingBankAccountId: selectedId,
    screenFocused,
    stalled: verificationStalled,
    // A verdict is also the authority for `isVerified` on this account's row in
    // the bank list — a different key, rendered by screens that never poll.
    ownerUserId: userId,
  });

  const stateByAccountId = useMemo(() => {
    const map: Record<string, BankVerificationUiState> = {};
    rawAccounts.forEach((account) => {
      map[account.id] = bankVerificationUiState(
        account,
        statuses[account.id]?.status,
      );
    });
    return map;
  }, [rawAccounts, statuses]);

  const selected = rawAccounts.find((a) => a.id === selectedId);
  const selectedState: BankVerificationUiState = selectedId
    ? (stateByAccountId[selectedId] ?? 'verifying')
    : 'verifying';
  const selectedStatusEntry = selectedId ? statuses[selectedId] : undefined;

  const setSelectedId = useCallback(
    (id: string) => {
      if (lockedBankId && id !== lockedBankId) {
        setActionError(BANK_LOCKED_COPY);
        return;
      }
      setActionError(undefined);
      setVerificationStalled(false);
      setVerificationUnavailable(false);
      waitStartedAt.current = null;
      setSelectedIdState(id);
    },
    [lockedBankId],
  );

  /**
   * Ask core-server to run verification for an account that has none.
   *
   * `NOT_INITIATED` means no verification log exists at all, so polling can
   * never resolve it — the readiness run has to be requested. Core-server
   * verifies `bankAccounts[0]` (the newest account), so this is only correct
   * for that one; for any other there is nothing the client can do but say so.
   */
  const requestVerification = useCallback(
    async (accountId: string) => {
      if (!accountId || accountId !== primaryAccountId) {
        setVerificationUnavailable(true);
        return;
      }
      if (preVerificationRequested.current.has(accountId)) return;
      preVerificationRequested.current.add(accountId);
      try {
        await preVerification.mutateAsync(undefined);
      } catch (cause) {
        logApiError(cause, {
          api: 'wealth/pre-verification',
          flow: FLOW,
          screen: 'bank_accounts',
          action: 'trigger_bank_verification',
          safePayload: { bank_id_present: true },
        });
        setVerificationUnavailable(true);
      }
    },
    [preVerification, primaryAccountId],
  );

  useEffect(() => {
    if (!screenFocused || !selectedId || selectedState !== 'not_started') {
      return;
    }
    void requestVerification(selectedId);
  }, [requestVerification, screenFocused, selectedId, selectedState]);

  // Bound the wait. Re-checked on a timer rather than with a one-shot timeout
  // so a backgrounded app still notices as soon as it comes back.
  const awaitingVerification =
    screenFocused &&
    Boolean(selectedId) &&
    (selectedState === 'verifying' || selectedState === 'not_started');

  useEffect(() => {
    if (!awaitingVerification) {
      waitStartedAt.current = null;
      return;
    }
    if (waitStartedAt.current == null) waitStartedAt.current = Date.now();
    if (verificationStalled) return;

    const timer = setInterval(() => {
      const startedAt = waitStartedAt.current;
      if (startedAt != null && Date.now() - startedAt > VERIFICATION_WAIT_MS) {
        setVerificationStalled(true);
      }
    }, 5_000);
    return () => clearInterval(timer);
  }, [awaitingVerification, verificationStalled]);

  useEffect(() => {
    if (!selectedStatusEntry?.unreadable) return;
    logApiError(new Error('bank verification status unreadable'), {
      api: 'users/bank-accounts/:id/verification-status',
      flow: FLOW,
      screen: 'bank_accounts',
      action: 'poll_bank_verification',
      safePayload: { bank_id_present: Boolean(selectedId) },
    });
  }, [selectedId, selectedStatusEntry?.unreadable]);

  // ── Selection ────────────────────────────────────────────────────────────
  // Prefer the account that can actually go forward. Picking `accounts[0]`
  // blindly parks the screen on a failed account until the user notices they
  // have to tap a different card.
  useEffect(() => {
    if (!rawAccounts.length) return;
    const locked = lockedBankId
      ? rawAccounts.find((a) => a.id === lockedBankId)
      : undefined;
    if (locked) {
      if (selectedId !== locked.id) setSelectedId(locked.id);
      return;
    }
    if (rawAccounts.some((a) => a.id === selectedId)) return;

    const verified = rawAccounts.find(
      (a) => stateByAccountId[a.id] === 'verified',
    );
    setSelectedId((verified ?? rawAccounts[0]).id);
  }, [lockedBankId, rawAccounts, selectedId, setSelectedId, stateByAccountId]);

  useEffect(() => {
    if (accountsQuery.error) {
      logApiError(accountsQuery.error, {
        api: 'users/:id/bank-accounts',
        flow: FLOW,
        screen: 'bank_accounts',
        action: 'list_banks',
        safePayload: {},
      });
    }
  }, [accountsQuery.error]);

  const handleBankFetchOutcome = useCallback(
    (outcome: BankFetchOutcome) => {
      if (outcome.kind === 'success') {
        void accountsQuery.refetch();
        return;
      }
      setActionError(
        outcome.status === 'EXPIRED'
          ? 'That bank verification expired. Add the account again to retry.'
          : "We couldn't confirm the bank fetch. Add the account again to retry.",
      );
    },
    [accountsQuery],
  );

  const {
    active: bankFetchActive,
    status: bankFetchStatus,
    unconfirmed: bankFetchReturnedUnconfirmed,
    degraded: bankFetchDegraded,
    fetching: bankFetchChecking,
    recheck: recheckBankFetchStatus,
  } = useBankFetchStatusOwner({
    enabled: screenFocused && Boolean(userId),
    owner: 'bank_select',
    onOutcome: handleBankFetchOutcome,
  });

  /**
   * Waiting has stopped being a plan — either the user came back without
   * approving, or the status cannot be read at all.
   *
   * Both end in the same place on this screen: an attempt that is not
   * progressing, with a re-check and a way to start over. The add-bank screen
   * separates them because it owns the retry; here the recovery is identical.
   */
  const bankFetchUnconfirmed =
    bankFetchReturnedUnconfirmed || bankFetchDegraded;

  /*
    Arm the list watch declared at the top of this hook.

    Three conditions, and the third is a budget rather than a behaviour: this
    route and the per-account verification poll share one 5/min allowance on
    `UsersController`, so two 15s polls at once would spend eight requests a
    minute and earn a 429 — turning a successful verification into "Couldn't
    load your bank accounts", which is the failure the poll cadences in
    `api/poll-intervals.ts` exist to prevent. While accounts are being verified
    that poll is already watching the same state, so this one stands down.
  */
  useEffect(() => {
    setWatchingBankRow(
      screenFocused && bankFetchActive && unverifiedIds.length === 0,
    );
  }, [bankFetchActive, screenFocused, unverifiedIds.length]);

  /**
   * A ₹1 attempt is still genuinely running.
   *
   * Not the same as "an attempt exists": once the user is back without having
   * approved it, this is over as far as the screen is concerned, however long
   * the transaction itself stays alive server-side.
   */
  const bankFetchWaiting =
    bankFetchActive && !bankFetchUnconfirmed && bankFetchStatus !== 'SUCCESS';

  /** "I've completed it" — read the ₹1 status and the account list once, now. */
  const recheckBankFetch = useCallback(async () => {
    await recheckBankFetchStatus();
    await accountsQuery.refetch();
    // `refetch` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recheckBankFetchStatus]);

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
  const hasAccounts = rawAccounts.length > 0;

  const awaitingRow =
    screenFocused &&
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

  const isVerified = selectedState === 'verified';
  const verificationFailed = selectedState === 'failed';
  const verificationUnreadable = Boolean(selectedStatusEntry?.unreadable);

  /**
   * Re-check the selected account.
   *
   * For an account with no verification log this also re-requests the readiness
   * run — core-server's `preCheck` re-submits any field whose log is missing,
   * PENDING or FAILED, so repeating it is safe and never creates a bank record.
   */
  const recheckVerification = useCallback(async () => {
    if (!selectedId) return;
    setVerificationStalled(false);
    setVerificationUnavailable(false);
    waitStartedAt.current = Date.now();
    preVerificationRequested.current.delete(selectedId);
    if (selectedState !== 'verified') {
      await requestVerification(selectedId);
    }
    await accountsQuery.refetch();
  }, [accountsQuery, requestVerification, selectedId, selectedState]);

  const remarks = sanitizeVerificationRemarks(selectedStatusEntry?.remarks);

  const verificationMessage = verificationFailed
    ? (remarks ?? VERIFICATION_FAILED_COPY)
    : verificationUnavailable
      ? VERIFICATION_UNAVAILABLE_COPY
      : verificationUnreadable
        ? VERIFICATION_UNREADABLE_COPY
        : verificationStalled
          ? VERIFICATION_STALLED_COPY
          : undefined;

  const accounts = useMemo(
    () =>
      rawAccounts.map((account) => ({
        ...account,
        isVerified: stateByAccountId[account.id] === 'verified',
      })),
    [rawAccounts, stateByAccountId],
  );

  /** True when core-server would accept an edit of the selected account. */
  const canEditSelected =
    Boolean(selected) && canEditBankAccount(selectedState);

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

    // A mandate already exists: core-server rejects a bank change outright
    // (`assertBankCanBeChanged`), so the only honest move is to carry on with
    // the account it was created for. No upsert at all — re-sending the same
    // bankId is a server-side no-op and a different one is a guaranteed 400.
    if (mandateLocked) {
      if (!lockedBankId) {
        setActionError(
          "We couldn't identify the bank linked to this AutoPay mandate. Return to the SIP and retry.",
        );
        return false;
      }
      if (lockedBankId && selectedId !== lockedBankId) {
        setActionError(BANK_LOCKED_COPY);
        return false;
      }
      setActionError(undefined);
      patchDraft({ investmentOrderId: orderId, bankId: selectedId, fundId });
      return true;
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
      const status = getErrorStatus(cause);
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'bank_accounts',
        action: 'link_bank',
        safePayload: {
          investment_order_id: orderId,
          bank_id_present: true,
          rejected_bank_change: status === 400 || status === 409,
        },
      });

      setActionError(
        status === 400 || status === 409
          ? BANK_CHANGE_REJECTED_COPY
          : errorCopy(cause, {
              api: 'wealth/investment-order',
              fallback: SELECT_FAILED_COPY,
            }),
      );
      return false;
    }
  }, [
    investmentOrderId,
    lockedBankId,
    mandateLocked,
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
      const selected = (await guardedSelect()) ?? false;
      if (!selected) haptics.error();
      return selected;
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: FLOW,
        screen: 'bank_accounts',
        action: 'link_bank',
        safePayload: { unexpected: true },
      });
      setActionError(SELECT_FAILED_COPY);
      haptics.error();
      return false;
    }
  }, [guardedSelect]);

  const retryAccounts = useCallback(async () => {
    await refetchUnavailableQueries([accountsQuery]);
  }, [accountsQuery]);

  return {
    accounts,
    selectedId,
    setSelectedId,
    selected,
    isVerified,
    /** Per-account verification state, for the list badges. */
    stateByAccountId,
    /** The selected account's state, for the CTA. */
    selectedState,
    /** Terminal FAILED from the verification poll — the user must pick another. */
    verificationFailed,
    /** Status could not be read at all. Not the same as a failed verification. */
    verificationUnreadable,
    /** Verification has been running past the point worth waiting on. */
    verificationStalled,
    /** No verification exists and the client cannot request one for this account. */
    verificationUnavailable,
    /**
     * Backend `remarks` explaining the failure. Kept out of `error` on purpose:
     * the account list must stay on screen so the user can pick another bank.
     */
    verificationMessage,
    /** Re-run/re-read verification for the selected account. */
    recheckVerification,
    /** Core-server would accept an edit of the selected account. */
    canEditSelected,
    /** A mandate exists, so this order's bank can no longer be changed. */
    mandateLocked,
    lockedBankId,
    /** Failure of the *selection*, shown beside the CTA — never replaces the list. */
    actionError,
    loading: accountsQuery.data === undefined && accountsQuery.isLoading,
    fetching: accountsQuery.isFetching,
    /** Failure of the *list* itself. Only this may take over the screen. */
    error: accountsUnavailable
      ? "We couldn't load your bank accounts."
      : undefined,
    // Suppress "no accounts" only while a fetch is genuinely still running —
    // gating on the cached status alone left the screen stuck on a spinner
    // forever when a user abandoned the UPI payment.
    empty:
      accountsQuery.data !== undefined &&
      accounts.length === 0 &&
      !awaitingRow &&
      !settleFailed &&
      !bankFetchWaiting &&
      !bankFetchUnconfirmed,
    /** A ₹1 UPI check is still running; the row it creates has not landed yet. */
    bankFetchWaiting,
    /** The user came back from the UPI app without completing the ₹1 request. */
    bankFetchUnconfirmed,
    /** True while the manual "I've completed it" check is in flight. */
    bankFetchChecking,
    recheckBankFetch,
    /** Waiting for the row a successful ₹1 fetch is about to create. */
    awaitingRow,
    /** The fetch reported success but no account ever appeared. */
    settleFailed,
    /** Dismiss the failed settle so the user can start a fresh fetch. */
    retryFetch,
    /** Only the bank-link upsert owns the primary CTA's submitting state. */
    selectionSubmitting: upsert.isPending,
    /** Verification recovery has its own action and loading state. */
    verificationActionLoading: preVerification.isPending,
    retry: retryAccounts,
    selectForOrder,
  };
}
