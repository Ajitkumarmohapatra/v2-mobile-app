import { useEffect, useMemo, useState } from 'react';

import {
  useBankFetchStatusQuery,
  useGetBankAccountVerificationStatusQuery,
  useGetUserBankAccountsQuery,
} from '@/api/queries/user/useUsersQueries';
import { useUpsertInvestmentOrderMutation } from '@/api/queries/wealth/useWealthQueries';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';
import { useInvestmentOrderFlowStore } from '@/store/wealth';

export function useBankAccounts() {
  const userId = useUserStore((s) => s.user?.id);
  const draft = useInvestmentOrderFlowStore((s) => s.draft);
  const patchDraft = useInvestmentOrderFlowStore((s) => s.patchDraft);
  const accountsQuery = useGetUserBankAccountsQuery(userId);
  const bankFetchStatus = useBankFetchStatusQuery({
    enabled: Boolean(
      userId && !accountsQuery.isLoading && !accountsQuery.data?.length,
    ),
    refetchInterval: 2500,
  });
  const upsert = useUpsertInvestmentOrderMutation();
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState<string>();
  const selected = accountsQuery.data?.find((a) => a.id === selectedId);
  const verification = useGetBankAccountVerificationStatusQuery(
    selected?.isVerified ? undefined : selectedId,
    {
      enabled: Boolean(selectedId && !selected?.isVerified),
      refetchInterval: 2500,
    },
  );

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
    selected?.isVerified || verification.data?.status === 'VERIFIED',
  );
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
    loading: accountsQuery.isLoading,
    fetching: accountsQuery.isFetching,
    error:
      error ??
      (accountsQuery.isError
        ? "We couldn't load your bank accounts."
        : undefined),
    empty:
      !accountsQuery.isLoading &&
      accounts.length === 0 &&
      bankFetchStatus.data?.status !== 'CREATED',
    actionLoading:
      upsert.isPending ||
      verification.isFetching ||
      bankFetchStatus.data?.status === 'CREATED',
    retry: accountsQuery.refetch,
    selectForOrder,
  };
}
