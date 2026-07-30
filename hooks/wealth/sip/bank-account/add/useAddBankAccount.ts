import { useCallback, useMemo, useState } from 'react';

import { useIfscLookupQuery } from '@/api/queries/lookup/useLookupQueries';
import { useCreateBankAccountMutation } from '@/api/queries/user/useUsersQueries';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy } from '@/lib/errors';
import { logApiError } from '@/lib/observability';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { useUserStore } from '@/store/user';

import { useBankFetch } from './useBankFetch';

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

const FLOW = 'wealth_bank_setup';
const CREATE_FAILED_COPY =
  "We couldn't add this bank account. Please check the details and retry.";
const SESSION_EXPIRED_COPY = 'Session expired. Please sign in again.';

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

  const runSubmit = useCallback(async () => {
    if (!canSubmit || !ifscQuery.data) return;
    if (!userId) {
      setError(SESSION_EXPIRED_COPY);
      return;
    }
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
        flow: FLOW,
        screen: 'bank_add',
        action: 'create_bank',
        safePayload: {
          ifsc_present: true,
          account_number_length: accountNumber.length,
        },
      });
      // Not opted into showing backend text, so a validation body or 5xx
      // message can never reach the screen — but offline and timeout do.
      setError(
        errorCopy(cause, {
          api: 'users/:id/bank-accounts',
          fallback: CREATE_FAILED_COPY,
        }),
      );
    }
  }, [
    accountNumber,
    canSubmit,
    createMutation,
    holderName,
    ifsc,
    ifscQuery.data,
    onCreated,
    userId,
  ]);

  /**
   * Starts the ₹1 UPI fetch. Completion is decided by polling inside
   * `useBankFetch` — not by the browser closing — so this only kicks it off.
   */
  const runFetchBank = useCallback(async () => {
    if (!userId) {
      setError(SESSION_EXPIRED_COPY);
      return;
    }
    setError(undefined);
    await bankFetch.start();
  }, [bankFetch, userId]);

  // Ref latches, not `isPending`: React Query flips that on a re-render, so a
  // fast double tap would otherwise create two bank accounts, or start two ₹1
  // pulls against the user's account.
  const guardedSubmit = useSubmitGuard(runSubmit);
  const guardedFetchBank = useSubmitGuard(runFetchBank);

  /** Last-resort catch so an unexpected throw never escapes to the console. */
  const runSafely = useCallback(
    async (action: () => Promise<unknown>, actionName: string) => {
      try {
        await action();
      } catch (cause) {
        logApiError(cause, {
          api: 'users/:id/bank-accounts',
          flow: FLOW,
          screen: 'bank_add',
          action: actionName,
          safePayload: { unexpected: true },
        });
        setError(CREATE_FAILED_COPY);
      }
    },
    [],
  );

  const submit = useCallback(
    () => runSafely(() => guardedSubmit(), 'create_bank'),
    [guardedSubmit, runSafely],
  );

  const fetchBank = useCallback(
    () => runSafely(() => guardedFetchBank(), 'initiate_bank_fetch'),
    [guardedFetchBank, runSafely],
  );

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
    /**
     * Bank identified by the typed IFSC. Present only once the lookup has
     * resolved, so the screen never labels an account with a guessed bank.
     */
    resolvedBank: ifscQuery.data
      ? {
          bankName: ifscQuery.data.bankName,
          branchName: ifscQuery.data.branchName,
          logo: getBankLogoSource(ifsc, ifscQuery.data.bankName),
        }
      : null,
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
