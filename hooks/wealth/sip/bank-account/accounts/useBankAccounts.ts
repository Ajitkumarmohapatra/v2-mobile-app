import { USERS_STATUS_POLL_MS } from '@/api/poll-intervals';
import {
  USERS_QUERY_KEYS,
  useBankVerificationStatuses,
  useGetUserBankAccountsQuery,
} from '@/api/queries/user/useUsersQueries';
import {
  useTriggerWealthPreVerificationMutation,
  useUpsertInvestmentOrderMutation,
} from '@/api/queries/wealth/useWealthQueries';
import type { BankAccountVerificationFailureCode } from '@/api/types/user.types';
import type { InvestmentOrderDetailsResponse } from '@/api/types/wealth';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy, getErrorStatus } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { isQueryUnavailable, refetchUnavailableQueries } from '@/lib/http';
import { logApiError } from '@/lib/observability';
import {
  bankVerificationMessage,
  bankVerificationRecovery,
  bankVerificationUiState,
  canEditBankAccount,
  readBankAccountNotVerifiedError,
  type BankVerificationUiState,
} from '@/lib/wealth/bank-verification-status';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const FLOW = 'wealth_bank_setup';
const VERIFICATION_POLL_MS = USERS_STATUS_POLL_MS;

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
/** Core-server refused the link because the investing partner has not verified the bank. */
const BANK_NOT_VERIFIED_FALLBACK_COPY =
  'This bank account is not verified for investing yet. Pick a verified account, or add one in your name.';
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
  preferredBankAccountId = '',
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
  preferredBankAccountId?: string;
  /** Only the visible bank screen may own background polling. */
  screenFocused: boolean;
}) {
  const userId = useUserStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const patchDraft = useInvestmentOrderFlowStore((s) => s.patchDraft);
  const accountsQuery = useGetUserBankAccountsQuery(userId);
  const accountsUnavailable = isQueryUnavailable(accountsQuery);
  const upsert = useUpsertInvestmentOrderMutation();
  const preVerification = useTriggerWealthPreVerificationMutation();
  const [selectedId, setSelectedIdState] = useState('');
  const preferredSelectionApplied = useRef(false);
  const preferredRefetched = useRef(false);
  const [actionError, setActionError] = useState<string>();

  const lockedBankId = mandateLocked ? (order?.bankId?.trim() ?? '') : '';

  // ── Verification status for every account, not only the selected one ─────
  // A card that cannot distinguish "still checking" from "rejected" is how a
  // failed account ends up silently pre-selected with a disabled CTA.
  const rawAccounts = useMemo(
    () => accountsQuery.data ?? [],
    [accountsQuery.data],
  );

  // The ₹1 hand-off (`preferredBankAccountId`, set via `verifyBankAccountId`)
  // can arrive with a list that predates the row: the account list is up to
  // five minutes fresh, so the first fetch after the hand-off may still be
  // missing it. While that is true, the screen must hold rather than show a
  // stale "no accounts"/wrong-preselection view.
  const awaitingPreferredRow =
    Boolean(preferredBankAccountId) &&
    accountsQuery.isFetching &&
    !rawAccounts.some((a) => a.id === preferredBankAccountId);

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
  const selectedFailureCode: BankAccountVerificationFailureCode | null =
    selected?.verification?.failureCode ?? null;
  const verificationRecovery = bankVerificationRecovery(selectedFailureCode);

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
    if (
      !screenFocused ||
      !selectedId ||
      selectedState !== 'not_started' ||
      awaitingPreferredRow
    ) {
      return;
    }
    void requestVerification(selectedId);
  }, [
    awaitingPreferredRow,
    requestVerification,
    screenFocused,
    selectedId,
    selectedState,
  ]);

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
  // The first account is the default; an existing mandate keeps its own bank.
  useEffect(() => {
    if (!rawAccounts.length || awaitingPreferredRow) return;
    const locked = lockedBankId
      ? rawAccounts.find((a) => a.id === lockedBankId)
      : undefined;
    if (locked) {
      if (selectedId !== locked.id) setSelectedId(locked.id);
      return;
    }
    if (
      !preferredSelectionApplied.current &&
      preferredBankAccountId &&
      rawAccounts.some((account) => account.id === preferredBankAccountId)
    ) {
      preferredSelectionApplied.current = true;
      setSelectedId(preferredBankAccountId);
      return;
    }
    if (rawAccounts.some((a) => a.id === selectedId)) return;
    setSelectedId(rawAccounts[0].id);
  }, [
    awaitingPreferredRow,
    lockedBankId,
    preferredBankAccountId,
    rawAccounts,
    selectedId,
    setSelectedId,
  ]);

  // A killed-and-relaunched app can resume with `verifyBankAccountId` in the
  // route against a cached list that predates the row; re-read it once.
  const { data: accountsData, refetch: refetchAccounts } = accountsQuery;
  useEffect(() => {
    if (
      preferredRefetched.current ||
      !preferredBankAccountId ||
      accountsData === undefined ||
      accountsData.some((account) => account.id === preferredBankAccountId)
    )
      return;
    preferredRefetched.current = true;
    // Joins a refetch the add screen's invalidation already started, if any.
    void refetchAccounts({ cancelRefetch: false });
  }, [accountsData, preferredBankAccountId, refetchAccounts]);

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
    await queryClient.refetchQueries({
      queryKey: USERS_QUERY_KEYS.bankVerificationStatus(selectedId),
      exact: true,
      type: 'active',
    });
    await accountsQuery.refetch();
  }, [
    accountsQuery,
    queryClient,
    requestVerification,
    selectedId,
    selectedState,
  ]);

  const failureCopy = bankVerificationMessage(
    selected,
    selectedStatusEntry?.remarks,
  );

  const verificationMessage = verificationFailed
    ? (failureCopy ?? VERIFICATION_FAILED_COPY)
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
    Boolean(selected) && canEditBankAccount(selectedState, selectedFailureCode);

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
      // Core-server's own verdict beats whatever this screen believed: the
      // row is stale, so re-read it and show the partner's explanation.
      const notVerified = readBankAccountNotVerifiedError(cause);
      if (notVerified) {
        logApiError(cause, {
          api: 'wealth/investment-order',
          flow: FLOW,
          screen: 'bank_accounts',
          action: 'link_bank',
          // `detail` survives sanitisation; a string in `safePayload` does not.
          detail: `failure_code=${notVerified.verification.failureCode ?? 'none'}`,
          safePayload: {
            investment_order_id: orderId,
            bank_id_present: true,
          },
        });
        void accountsQuery.refetch();
        setActionError(
          notVerified.verification.message?.trim() ||
            BANK_NOT_VERIFIED_FALLBACK_COPY,
        );
        return false;
      }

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
    accountsQuery,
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
    /** Why the investing partner rejected the selected account, if it did. */
    selectedFailureCode,
    /** Whether an edit can still help, or only a different account can. */
    verificationRecovery,
    /** A mandate exists, so this order's bank can no longer be changed. */
    mandateLocked,
    lockedBankId,
    /** Failure of the *selection*, shown beside the CTA — never replaces the list. */
    actionError,
    loading:
      (accountsQuery.data === undefined && accountsQuery.isLoading) ||
      awaitingPreferredRow,
    fetching: accountsQuery.isFetching,
    /** Failure of the *list* itself. Only this may take over the screen. */
    error: accountsUnavailable
      ? "We couldn't load your bank accounts."
      : undefined,
    empty: accountsQuery.data !== undefined && accounts.length === 0,
    /** Only the bank-link upsert owns the primary CTA's submitting state. */
    selectionSubmitting: upsert.isPending,
    /** Verification recovery has its own action and loading state. */
    verificationActionLoading: preVerification.isPending,
    retry: retryAccounts,
    selectForOrder,
  };
}
