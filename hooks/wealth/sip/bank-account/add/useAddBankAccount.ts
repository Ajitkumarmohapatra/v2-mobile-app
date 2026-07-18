import { useCallback, useMemo, useState } from 'react';

import { useIfscLookupQuery } from '@/api/queries/lookup/useLookupQueries';
import { useCreateBankAccountMutation } from '@/api/queries/user/useUsersQueries';
import { logApiError } from '@/lib/observability';
import { useUserStore } from '@/store/user';

import { useBankFetch } from './useBankFetch';

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export function useAddBankAccount(onCreated: () => void) {
  const userId = useUserStore((s) => s.user?.id);
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [reAccountNumber, setReAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [error, setError] = useState<string>();
  const ifscQuery = useIfscLookupQuery(ifsc);
  const createMutation = useCreateBankAccountMutation(userId);

  const bankFetch = useBankFetch({
    onSuccess: useCallback(() => onCreated(), [onCreated]),
  });

  const canSubmit = useMemo(
    () =>
      Boolean(userId) &&
      holderName.trim().length >= 2 &&
      /^\d{9,18}$/.test(accountNumber) &&
      accountNumber === reAccountNumber &&
      IFSC_REGEX.test(ifsc) &&
      Boolean(ifscQuery.data),
    [accountNumber, holderName, ifsc, ifscQuery.data, reAccountNumber, userId],
  );

  async function submit() {
    if (!canSubmit || !userId || !ifscQuery.data) return;
    setError(undefined);
    try {
      await createMutation.mutateAsync({
        id: userId,
        data: {
          accountNumber,
          accountHolderName: holderName.trim(),
          accountType: 'SAVINGS',
          ifscCode: ifsc,
          bankName: ifscQuery.data.bankName,
          branchName: ifscQuery.data.branchName,
        },
      });
      onCreated();
    } catch (cause) {
      logApiError(cause, {
        api: 'users/:id/bank-accounts',
        flow: 'wealth_bank_setup',
        screen: 'bank_add',
        action: 'create_bank',
        safePayload: {
          ifsc_present: true,
          account_number_length: accountNumber.length,
        },
      });
      setError(
        "We couldn't add this bank account. Please check the details and retry.",
      );
    }
  }

  /**
   * Starts the ₹1 UPI fetch. Completion is decided by polling inside
   * `useBankFetch` — not by the browser closing — so this only kicks it off.
   */
  const fetchBank = useCallback(async () => {
    setError(undefined);
    await bankFetch.start();
  }, [bankFetch]);

  return {
    holderName,
    setHolderName,
    accountNumber,
    setAccountNumber: (v: string) =>
      setAccountNumber(v.replace(/\D/g, '').slice(0, 18)),
    reAccountNumber,
    setReAccountNumber: (v: string) =>
      setReAccountNumber(v.replace(/\D/g, '').slice(0, 18)),
    ifsc,
    setIfsc: (v: string) =>
      setIfsc(
        v
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 11),
      ),
    ifscLoading: ifscQuery.isFetching,
    ifscError:
      IFSC_REGEX.test(ifsc) && ifscQuery.isError ? 'IFSC not found' : undefined,
    canSubmit,
    /** One flag for every call on this screen, so only a single loader shows. */
    loading: createMutation.isPending || bankFetch.pending,
    /** True while the ₹1 fetch is in flight/awaiting the UPI payment. */
    fetching: bankFetch.pending,
    error: error ?? bankFetch.error,
    submit,
    fetchBank,
    resetFetch: bankFetch.reset,
  };
}
