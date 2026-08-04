import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useIfscLookupQuery } from '@/api/queries/lookup/useLookupQueries';
import {
  useCreateBankAccountMutation,
  useGetUserBankAccountsQuery,
  useUpdateBankAccountMutation,
} from '@/api/queries/user/useUsersQueries';
import { useSubmitGuard } from '@/hooks/shared';
import { errorCopy, errorMessageIncludes } from '@/lib/errors';
import { haptics } from '@/lib/feedback';
import { logApiError } from '@/lib/observability';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { useUserStore } from '@/store/user';

import { useBankFetch } from './useBankFetch';

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
/** Core-server's own account-holder rule (`bank-account.constants`). */
const HOLDER_NAME_REGEX = /^[A-Za-z .'-]+$/;

const FLOW = 'wealth_bank_setup';
const CREATE_FAILED_COPY =
  "We couldn't add this bank account. Please check the details and retry.";
const UPDATE_FAILED_COPY =
  "We couldn't update this bank account. Please check the details and retry.";
const DUPLICATE_COPY = 'You have already added this bank account.';
const ALREADY_VERIFIED_COPY =
  'This bank account is already verified, so its details can no longer be edited.';
const SESSION_EXPIRED_COPY = 'Session expired. Please sign in again.';

/**
 * Title-case a typed name the way core-server stores it, without fighting the
 * user mid-word: trailing spaces are preserved so the next word can be typed.
 */
export function normalizeHolderNameInput(value: string): string {
  const collapsed = value.replace(/\s+/g, ' ').replace(/^\s/, '');
  const hasTrailingSpace = collapsed.endsWith(' ');
  const normalized = collapsed
    .trim()
    .toLowerCase()
    .replace(
      /(^|[\s.'-])([a-z])/g,
      (_match, separator: string, letter: string) =>
        `${separator}${letter.toUpperCase()}`,
    );
  return hasTrailingSpace && normalized ? `${normalized} ` : normalized;
}

export interface UseAddBankAccountOptions {
  /**
   * Editing an existing account instead of adding one.
   *
   * Core-server accepts an edit only while the account is unverified
   * (`POST /users/bank-accounts/:id` 400s otherwise) and resets verification
   * on success, which is exactly the recovery path for a rejected account.
   */
  bankAccountId?: string;
}

export function useAddBankAccount(
  onCreated: () => void,
  options: UseAddBankAccountOptions = {},
) {
  const userId = useUserStore((s) => s.user?.id);
  const bankAccountId = options.bankAccountId?.trim() ?? '';
  const isEditing = Boolean(bankAccountId);
  const [holderName, setHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [reAccountNumber, setReAccountNumber] = useState('');
  const [ifsc, setIfsc] = useState('');
  const [error, setError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<{
    holderName?: string;
    accountNumber?: string;
    reAccountNumber?: string;
    ifsc?: string;
  }>({});
  const [shakeSignal, setShakeSignal] = useState({
    holderName: 0,
    accountNumber: 0,
    reAccountNumber: 0,
    ifsc: 0,
  });

  /** Every rejection of the form buzzes, whichever branch produced the copy. */
  const fail = useCallback((copy: string) => {
    setError(copy);
    haptics.error();
  }, []);

  const ifscQuery = useIfscLookupQuery(ifsc);
  const createMutation = useCreateBankAccountMutation(userId);
  const updateMutation = useUpdateBankAccountMutation(userId);

  const accountsQuery = useGetUserBankAccountsQuery(
    isEditing ? userId : undefined,
  );
  const editedAccount = isEditing
    ? accountsQuery.data?.find((account) => account.id === bankAccountId)
    : undefined;

  // Prefill once. The account number is deliberately left blank: the list
  // endpoint masks it, so the stored value cannot be edited — it has to be
  // retyped, which is also the confirmation that the correction is deliberate.
  const bankFetch = useBankFetch({
    onSuccess: useCallback(() => onCreated(), [onCreated]),
  });

  const prefilled = useRef(false);
  useEffect(() => {
    if (!isEditing || prefilled.current || !editedAccount) return;
    prefilled.current = true;
    setHolderName(normalizeHolderNameInput(editedAccount.accountHolderName));
    setIfsc((editedAccount.ifscCode ?? '').toUpperCase());
  }, [editedAccount, isEditing]);

  const canSubmit = useMemo(
    () =>
      Boolean(userId) &&
      (!isEditing || Boolean(editedAccount)) &&
      holderName.trim().length >= 2 &&
      holderName.trim().length <= 100 &&
      HOLDER_NAME_REGEX.test(holderName.trim()) &&
      /^\d{9,18}$/.test(accountNumber) &&
      accountNumber === reAccountNumber &&
      IFSC_REGEX.test(ifsc) &&
      Boolean(ifscQuery.data),
    [
      accountNumber,
      editedAccount,
      holderName,
      ifsc,
      ifscQuery.data,
      isEditing,
      reAccountNumber,
      userId,
    ],
  );

  const runSubmit = useCallback(async () => {
    const nextErrors = {
      holderName:
        holderName.trim().length < 2 ||
        holderName.trim().length > 100 ||
        !HOLDER_NAME_REGEX.test(holderName.trim())
          ? 'Enter the account holder name as shown in bank records'
          : undefined,
      accountNumber: !/^\d{9,18}$/.test(accountNumber)
        ? 'Enter a valid 9–18 digit account number'
        : undefined,
      reAccountNumber:
        accountNumber !== reAccountNumber
          ? 'Account numbers do not match'
          : undefined,
      ifsc:
        !IFSC_REGEX.test(ifsc) || !ifscQuery.data
          ? 'Enter a valid IFSC code'
          : undefined,
    };
    setFieldErrors(nextErrors);
    const firstInvalid = (
      ['holderName', 'accountNumber', 'reAccountNumber', 'ifsc'] as const
    ).find((field) => Boolean(nextErrors[field]));
    if (firstInvalid) {
      setShakeSignal((current) => ({
        ...current,
        [firstInvalid]: current[firstInvalid] + 1,
      }));
      haptics.error();
      return;
    }
    if (!canSubmit || !ifscQuery.data) return;
    if (!userId) {
      fail(SESSION_EXPIRED_COPY);
      return;
    }
    setError(undefined);
    const api = isEditing
      ? 'users/bank-accounts/:id'
      : 'users/:id/bank-accounts';
    try {
      if (isEditing) {
        await updateMutation.mutateAsync({
          bankAccountId,
          data: {
            accountNumber,
            accountHolderName: holderName.trim(),
            ifscCode: ifsc,
            // Keep whatever type the account already had; core-server derives
            // bank and branch itself from the IFSC.
            accountType: editedAccount?.accountType ?? 'SAVINGS',
          },
        });
      } else {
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
      }
      onCreated();
    } catch (cause) {
      logApiError(cause, {
        api,
        flow: FLOW,
        screen: 'bank_add',
        action: isEditing ? 'update_bank' : 'create_bank',
        safePayload: {
          ifsc_present: true,
          account_number_length: accountNumber.length,
        },
      });

      // Two documented 400s the user can actually act on. Matched on the
      // backend's own wording rather than shown verbatim, so the copy stays
      // ours and a 5xx body can never reach the screen.
      if (errorMessageIncludes(cause, 'already verified')) {
        fail(ALREADY_VERIFIED_COPY);
        return;
      }
      if (errorMessageIncludes(cause, 'already have a bank account')) {
        fail(DUPLICATE_COPY);
        return;
      }

      // Not opted into showing backend text, so a validation body or 5xx
      // message can never reach the screen — but offline and timeout do.
      fail(
        errorCopy(cause, {
          api,
          fallback: isEditing ? UPDATE_FAILED_COPY : CREATE_FAILED_COPY,
        }),
      );
    }
  }, [
    accountNumber,
    bankAccountId,
    canSubmit,
    createMutation,
    editedAccount?.accountType,
    fail,
    holderName,
    ifsc,
    ifscQuery.data,
    isEditing,
    onCreated,
    reAccountNumber,
    updateMutation,
    userId,
  ]);

  /**
   * Starts the ₹1 UPI fetch. Completion is decided by polling inside
   * `useBankFetch` — not by the browser closing — so this only kicks it off.
   */
  const runFetchBank = useCallback(async () => {
    if (!userId) {
      fail(SESSION_EXPIRED_COPY);
      return;
    }
    setError(undefined);
    await bankFetch.start();
  }, [bankFetch, fail, userId]);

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
        fail(CREATE_FAILED_COPY);
      }
    },
    [fail],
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
    /** True when this screen is correcting an existing account. */
    isEditing,
    /** The account being edited, once the list has loaded. */
    editedAccount,
    holderName,
    setHolderName: (v: string) => {
      setHolderName(normalizeHolderNameInput(v));
      setFieldErrors((current) => ({ ...current, holderName: undefined }));
    },
    accountNumber,
    setAccountNumber: (v: string) => {
      setAccountNumber(v.replace(/\D/g, '').slice(0, 18));
      setFieldErrors((current) => ({ ...current, accountNumber: undefined }));
    },
    reAccountNumber,
    setReAccountNumber: (v: string) => {
      setReAccountNumber(v.replace(/\D/g, '').slice(0, 18));
      setFieldErrors((current) => ({
        ...current,
        reAccountNumber: undefined,
      }));
    },
    ifsc,
    setIfsc: (v: string) => {
      setIfsc(
        v
          .replace(/[^a-zA-Z0-9]/g, '')
          .toUpperCase()
          .slice(0, 11),
      );
      setFieldErrors((current) => ({ ...current, ifsc: undefined }));
    },
    fieldErrors,
    shakeSignal,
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
    loading:
      createMutation.isPending ||
      updateMutation.isPending ||
      bankFetch.pending ||
      (isEditing && accountsQuery.isLoading),
    /** True while the ₹1 fetch is in flight/awaiting the UPI payment. */
    fetching: bankFetch.pending,
    error: error ?? bankFetch.error,
    submit,
    fetchBank,
    resetFetch: bankFetch.reset,
  };
}
