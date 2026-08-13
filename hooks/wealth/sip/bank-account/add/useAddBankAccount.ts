import { BANK_ROW_WATCH_MS } from '@/api/poll-intervals';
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
import {
  bankInputCopy,
  IFSC_REGEX,
  sanitizeHolderNameInput,
  sanitizeIfscInput,
  validateAccountNumber,
  validateHolderName,
  validateIfsc,
  validateReAccountNumber,
} from '@/lib/wealth/bank-account-input';
import { getBankLogoSource } from '@/lib/wealth/bank-branding';
import { useUserStore } from '@/store/user';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useBankFetch } from './useBankFetch';

const FLOW = 'wealth_bank_setup';
const CREATE_FAILED_COPY =
  "We couldn't add this bank account. Please check the details and retry.";
const UPDATE_FAILED_COPY =
  "We couldn't update this bank account. Please check the details and retry.";
const DUPLICATE_COPY = 'You have already added this bank account.';
const ALREADY_VERIFIED_COPY =
  'This bank account is already verified, so its details can no longer be edited.';
const SESSION_EXPIRED_COPY = 'Session expired. Please sign in again.';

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

  /**
   * Read for every visit, not only edits.
   *
   * The bank row is written by core-server's RPD listener, independently of the
   * verification status this screen polls. So the list gaining an account is
   * proof the ₹1 check went through even when the status read never says so —
   * the one success signal available without a callback from the payment page.
   * Cached for five minutes and shared with the select screen, so this costs
   * nothing on the way in.
   */
  const [watchingBankRow, setWatchingBankRow] = useState(false);
  const accountsQuery = useGetUserBankAccountsQuery(userId, {
    refetchInterval: watchingBankRow ? BANK_ROW_WATCH_MS : false,
  });
  const editedAccount = isEditing
    ? accountsQuery.data?.find((account) => account.id === bankAccountId)
    : undefined;

  // Prefill once. The account number is deliberately left blank: the list
  // endpoint masks it, so the stored value cannot be edited — it has to be
  // retyped, which is also the confirmation that the correction is deliberate.
  const bankFetch = useBankFetch({
    onSuccess: useCallback(() => onCreated(), [onCreated]),
  });

  /**
   * Account count when the current ₹1 attempt was started.
   *
   * `null` means "not known", which is emphatically not the same as zero: with
   * the two conflated, a user who already had accounts and whose list had not
   * loaded got a baseline of 0, and the very next read — their existing
   * accounts, unchanged — counted as the new row arriving. The screen then
   * announced a bank it had not added. Nothing may be concluded from a baseline
   * we never established.
   */
  const accountsBeforeFetch = useRef<number | null>(null);
  const prefilled = useRef(false);
  useEffect(() => {
    if (!isEditing || prefilled.current || !editedAccount) return;
    prefilled.current = true;
    // Prefill goes through the same sanitizer as typing: a stored name that
    // predates these rules must not slip in unchecked.
    setHolderName(
      sanitizeHolderNameInput(editedAccount.accountHolderName).value,
    );
    setIfsc(sanitizeIfscInput(editedAccount.ifscCode ?? '').value);
  }, [editedAccount, isEditing]);

  const canSubmit = useMemo(
    () =>
      Boolean(userId) &&
      (!isEditing || Boolean(editedAccount)) &&
      !validateHolderName(holderName) &&
      !validateAccountNumber(accountNumber) &&
      !validateReAccountNumber(accountNumber, reAccountNumber, {
        final: true,
      }) &&
      !validateIfsc(ifsc) &&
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
    const trimmedHolderName = holderName.trim();
    const trimmedAccountNumber = accountNumber.trim();
    const trimmedIfsc = ifsc.trim();
    const nextErrors = {
      holderName: validateHolderName(holderName),
      accountNumber: validateAccountNumber(accountNumber),
      reAccountNumber: validateReAccountNumber(accountNumber, reAccountNumber, {
        final: true,
      }),
      // A well-formed IFSC that the lookup could not resolve is still not a
      // usable one, so it fails the field the same way a malformed one does.
      ifsc:
        validateIfsc(ifsc) ??
        (ifscQuery.data ? undefined : bankInputCopy.ifscInvalid),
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
            accountNumber: trimmedAccountNumber,
            accountHolderName: trimmedHolderName,
            ifscCode: trimmedIfsc,
            // Keep whatever type the account already had; core-server derives
            // bank and branch itself from the IFSC.
            accountType: editedAccount?.accountType ?? 'SAVINGS',
          },
        });
      } else {
        await createMutation.mutateAsync({
          id: userId,
          data: {
            accountNumber: trimmedAccountNumber,
            accountHolderName: trimmedHolderName,
            accountType: 'SAVINGS',
            ifscCode: trimmedIfsc,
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
    /*
      What "no account yet" looked like before this attempt, so a row that
      appears while the user is away can be recognised as its result.

      Read before the hand-off, and read for real: an unloaded or errored list
      is settled first, because a baseline is the only thing that gives the row
      watcher below its meaning. If it still cannot be established, the watcher
      stays off and the status endpoint remains the sole authority — degraded,
      but never wrong.
    */
    let baseline = accountsQuery.data?.length ?? null;
    if (baseline == null) {
      const settled = await accountsQuery.refetch();
      baseline = settled.data?.length ?? null;
    }
    accountsBeforeFetch.current = baseline;
    await bankFetch.start();
    // `refetch` is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountsQuery.data?.length, bankFetch, fail, userId]);

  /**
   * Watch for the row itself, for as long as an attempt is unresolved.
   *
   * The ₹1 verification has two independent completions and only one of them is
   * observable through `bank/verification/status`: core-server's RPD listener
   * writes the bank row on its own, and that endpoint reports on the newest
   * attempt alone — so a status read can lag, fail, or answer about a different
   * transaction entirely while the account the user was promised already
   * exists. Polling the list is the second signal, and the more truthful one:
   * an account cannot appear unless the check went through.
   *
   * Paced at the `UsersController` budget, and only while there is something to
   * wait for. TanStack pauses interval polling when the app is not focused, so
   * this costs nothing during the UPI hand-off itself and resumes exactly when
   * the user comes back — which is when the row usually lands.
   */
  const attemptUnresolved =
    bankFetch.pending || bankFetch.unconfirmed || bankFetch.degraded;
  const canWatchBankRow =
    attemptUnresolved && accountsBeforeFetch.current != null;
  useEffect(() => {
    setWatchingBankRow(canWatchBankRow);
  }, [canWatchBankRow]);

  /**
   * The row landed, so the ₹1 check succeeded whatever the status says.
   *
   * Latched: this ends the screen, and it must do so once even though the count
   * it reads stays elevated for every render afterwards.
   */
  const rowHandled = useRef(false);
  const accountCount = accountsQuery.data?.length ?? null;
  // The callbacks, not the hook's return object — that is a fresh literal on
  // every render and would re-run this on each one.
  const abandonFetch = bankFetch.abandon;
  useEffect(() => {
    if (!attemptUnresolved) {
      rowHandled.current = false;
      return;
    }
    if (rowHandled.current) return;
    const before = accountsBeforeFetch.current;
    if (before == null || accountCount == null || accountCount <= before)
      return;

    rowHandled.current = true;
    accountsBeforeFetch.current = null;
    setWatchingBankRow(false);
    // Finished, not merely stepped away from: leaving it live would keep a poll
    // running against a transaction whose outcome is already on file.
    abandonFetch();
    onCreated();
  }, [abandonFetch, accountCount, attemptUnresolved, onCreated]);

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

  // Typing, pasting, predictive text and OS autofill all arrive through
  // `onChangeText`, and the field's variant has already filtered every one of
  // them against the same allow-lists this file validates with — so the value
  // landing here is charset-clean by construction, and `validate*` below is the
  // gate that proves it before the payload goes out.
  //
  // What is deliberately *not* done here any more is title-casing. Running
  // `normalizeHolderName` on every keystroke rewrote text in front of the caret
  // — it collapses whitespace, so the value changes length — and the platform
  // answers that by parking the caret at the end of the field. It now runs once,
  // on blur, as the variant's formatter.
  const handleHolderNameChange = useCallback((value: string) => {
    setHolderName(value);
    setFieldErrors((current) =>
      current.holderName ? { ...current, holderName: undefined } : current,
    );
  }, []);

  const handleAccountNumberChange = useCallback(
    (value: string) => {
      setAccountNumber(value);
      setFieldErrors((current) => ({
        ...current,
        accountNumber: undefined,
        // Correcting the first field re-judges the confirmation against it.
        reAccountNumber: validateReAccountNumber(value, reAccountNumber),
      }));
    },
    [reAccountNumber],
  );

  const handleReAccountNumberChange = useCallback(
    (value: string) => {
      setReAccountNumber(value);
      setFieldErrors((current) => ({
        ...current,
        reAccountNumber: validateReAccountNumber(accountNumber, value),
      }));
    },
    [accountNumber],
  );

  const handleIfscChange = useCallback((value: string) => {
    setIfsc(value);
    setFieldErrors((current) =>
      current.ifsc ? { ...current, ifsc: undefined } : current,
    );
  }, []);

  // Blur judges the whole field — length included. A field left untouched
  // stays quiet; emptiness is the submit's business, not the tab key's.
  const handleHolderNameBlur = useCallback(() => {
    setFieldErrors((current) => ({
      ...current,
      holderName: holderName.trim()
        ? validateHolderName(holderName)
        : undefined,
    }));
  }, [holderName]);

  const handleAccountNumberBlur = useCallback(() => {
    setFieldErrors((current) => ({
      ...current,
      accountNumber: accountNumber
        ? validateAccountNumber(accountNumber)
        : undefined,
    }));
  }, [accountNumber]);

  const handleReAccountNumberBlur = useCallback(() => {
    setFieldErrors((current) => ({
      ...current,
      reAccountNumber: reAccountNumber
        ? validateReAccountNumber(accountNumber, reAccountNumber, {
            final: true,
          })
        : undefined,
    }));
  }, [accountNumber, reAccountNumber]);

  const handleIfscBlur = useCallback(() => {
    setFieldErrors((current) => ({
      ...current,
      ifsc: ifsc ? validateIfsc(ifsc) : undefined,
    }));
  }, [ifsc]);

  return {
    /** True when this screen is correcting an existing account. */
    isEditing,
    /** The account being edited, once the list has loaded. */
    editedAccount,
    holderName,
    setHolderName: handleHolderNameChange,
    onHolderNameBlur: handleHolderNameBlur,
    accountNumber,
    setAccountNumber: handleAccountNumberChange,
    onAccountNumberBlur: handleAccountNumberBlur,
    reAccountNumber,
    setReAccountNumber: handleReAccountNumberChange,
    onReAccountNumberBlur: handleReAccountNumberBlur,
    ifsc,
    setIfsc: handleIfscChange,
    onIfscBlur: handleIfscBlur,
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
    /** The user returned from the UPI app without the ₹1 request going through. */
    fetchUnconfirmed: bankFetch.unconfirmed,
    /** The attempt is live but unreadable — offer another check, not a verdict. */
    fetchDegraded: bankFetch.degraded,
    fetchDegradedMessage: bankFetch.degradedMessage,
    /** Outcome of the last manual "I've completed it" check. */
    fetchRecheckMessage: bankFetch.recheckMessage,
    fetchRechecking: bankFetch.rechecking,
    error: error ?? bankFetch.error,
    submit,
    fetchBank,
    recheckFetch: bankFetch.recheck,
    resetFetch: bankFetch.reset,
  };
}
