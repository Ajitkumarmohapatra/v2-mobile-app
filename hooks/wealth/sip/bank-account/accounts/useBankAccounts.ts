import { useEffect, useMemo, useState } from 'react';

import {
  useBankFetchStatusQuery,
  useGetBankAccountVerificationStatusQuery,
  useGetUserBankAccountsQuery,
} from '@/api/queries/user/useUsersQueries';
import { useUpsertInvestmentOrderMutation } from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import {
  isBankFetchSessionActive,
  useInvestmentOrderFlowStore,
  useWealthBankFetchStore,
} from '@/store/wealth';

export function useBankAccounts() {
  const userId = useUserStore((s) => s.user?.id);
  const draft = useInvestmentOrderFlowStore((s) => s.draft);
  const patchDraft = useInvestmentOrderFlowStore((s) => s.patchDraft);
  const accountsQuery = useGetUserBankAccountsQuery(userId);

  // Only poll when a ₹1 fetch is genuinely in flight. `bank/verification/status`
  // 404s ("No bank verification found") when no attempt exists, so polling on
  // "user has no accounts" alone 404s every 2.5s forever and floods PostHog and
  // Crashlytics via the axios interceptor.
  const bankFetchSession = useWealthBankFetchStore((s) => s.session);
  const bankFetchHydrated = useWealthBankFetchStore((s) => s._hasHydrated);
  const bankFetchActive =
    bankFetchHydrated && isBankFetchSessionActive(bankFetchSession);

  const bankFetchStatus = useBankFetchStatusQuery({
    enabled: Boolean(userId) && bankFetchActive,
    refetchInterval: bankFetchActive ? 2500 : false,
  });
  const upsert = useUpsertInvestmentOrderMutation();
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState<string>();
  const selected = accountsQuery.data?.find((a) => a.id === selectedId);

  // VERIFIED/FAILED are terminal — latch them so polling stops. Without this the
  // status is re-fetched every 2.5s forever, and a FAILED account sits on
  // "Verification in progress" with no way out.
  const [verificationTerminal, setVerificationTerminal] = useState<
    'VERIFIED' | 'FAILED' | null
  >(null);

  useEffect(() => {
    setVerificationTerminal(null);
  }, [selectedId]);

  const verification = useGetBankAccountVerificationStatusQuery(
    selected?.isVerified ? undefined : selectedId,
    {
      enabled: Boolean(
        selectedId && !selected?.isVerified && !verificationTerminal,
      ),
      refetchInterval: verificationTerminal ? false : 2500,
    },
  );

  useEffect(() => {
    const status = verification.data?.status;
    if (status === 'VERIFIED' || status === 'FAILED') {
      setVerificationTerminal(status);
    }
  }, [verification.data?.status]);

  useEffect(() => {
    if (!verification.error) return;
    logApiError(verification.error, {
      api: 'users/bank-accounts/:id/verification-status',
      flow: 'wealth_bank_setup',
      screen: 'bank_accounts',
      action: 'poll_bank_verification',
      safePayload: { bank_id_present: Boolean(selectedId) },
    });
  }, [selectedId, verification.error]);

  useEffect(() => {
    const accounts = accountsQuery.data ?? [];
    if (accounts.length && !accounts.some((a) => a.id === selectedId)) {
      setSelectedId(accounts[0].id);
    }
  }, [accountsQuery.data, selectedId]);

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

  const isVerified = Boolean(
    selected?.isVerified ||
    verificationTerminal === 'VERIFIED' ||
    verification.data?.status === 'VERIFIED',
  );

  const verificationFailed = verificationTerminal === 'FAILED';
  // `remarks` is the backend's own human-readable reason for the failure; fall
  // back only when it sends none.
  const verificationMessage = verificationFailed
    ? (verification.data?.remarks ??
      "We couldn't verify this account. Try another bank account.")
    : undefined;
  const accounts = useMemo(
    () =>
      (accountsQuery.data ?? []).map((a) => ({
        ...a,
        isVerified: a.id === selectedId ? isVerified : a.isVerified,
      })),
    [accountsQuery.data, isVerified, selectedId],
  );

  async function selectForOrder() {
    if (!selectedId || !draft?.investmentOrderId || !draft.fundId) {
      setError(
        'Your investment setup is incomplete. Please restart the SIP setup.',
      );
      return false;
    }
    setError(undefined);
    try {
      await upsert.mutateAsync({
        investmentOrderId: draft.investmentOrderId,
        fundId: draft.fundId,
        amount: draft.amount,
        frequency: draft.frequency,
        startDate: draft.startDate || null,
        systematic: draft.systematic,
        bankId: selectedId,
      });
      patchDraft({ bankId: selectedId });
      return true;
    } catch (cause) {
      logApiError(cause, {
        api: 'wealth/investment-order',
        flow: 'wealth_bank_setup',
        screen: 'bank_accounts',
        action: 'link_bank',
        safePayload: {
          investment_order_id: draft.investmentOrderId,
          bank_id_present: true,
        },
      });
      setError("We couldn't select this account. Please retry.");
      return false;
    }
  }

  return {
    accounts,
    selectedId,
    setSelectedId,
    selected,
    isVerified,
    /** Terminal FAILED from the verification poll — the user must pick another. */
    verificationFailed,
    /**
     * Backend `remarks` explaining the failure. Kept out of `error` on purpose:
     * the account list must stay on screen so the user can pick another bank.
     */
    verificationMessage,
    loading: accountsQuery.isLoading,
    fetching: accountsQuery.isFetching,
    error:
      error ??
      (accountsQuery.isError
        ? "We couldn't load your bank accounts."
        : undefined),
    // Suppress "no accounts" only while a fetch is genuinely still running —
    // gating on the cached status alone left the screen stuck on a spinner
    // forever when a user abandoned the UPI payment.
    empty:
      !accountsQuery.isLoading &&
      accounts.length === 0 &&
      !(bankFetchActive && bankFetchStatus.data?.status === 'CREATED'),
    actionLoading:
      upsert.isPending ||
      verification.isFetching ||
      (bankFetchActive && bankFetchStatus.data?.status === 'CREATED'),
    retry: accountsQuery.refetch,
    selectForOrder,
  };
}
