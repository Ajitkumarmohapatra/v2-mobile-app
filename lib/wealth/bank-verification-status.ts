import { ApiError } from '@/api/errors';
import {
  BANK_ACCOUNT_NOT_VERIFIED_ERROR,
  BankVerificationStatusEnum,
  type BankAccountNotVerifiedErrorBody,
  type BankAccountResponseDto,
  type BankAccountVerificationFailureCode,
  type BankVerificationStatus,
} from '@/api/types/user.types';

export type BankVerificationUiState =
  'verified' | 'verifying' | 'failed' | 'not_started';

export function isTerminalBankVerification(
  status: BankVerificationStatus | null | undefined,
): boolean {
  return (
    status === BankVerificationStatusEnum.VERIFIED ||
    status === BankVerificationStatusEnum.FAILED
  );
}

export interface BankVerificationPollingState {
  bankAccountId: string;
  selectedBankAccountId: string;
  screenFocused: boolean;
  terminal: boolean;
  stalled: boolean;
}

export function shouldPollBankVerification(
  state: BankVerificationPollingState,
): boolean {
  return (
    Boolean(state.bankAccountId) &&
    state.bankAccountId === state.selectedBankAccountId &&
    state.screenFocused &&
    !state.terminal &&
    !state.stalled
  );
}

export function bankVerificationUiState(
  account:
    | Pick<BankAccountResponseDto, 'isVerified' | 'verification'>
    | null
    | undefined,
  status: BankVerificationStatus | null | undefined,
): BankVerificationUiState {
  const rowVerdict = account?.verification?.status;
  if (account?.isVerified || rowVerdict === 'VERIFIED') return 'verified';
  if (status === BankVerificationStatusEnum.VERIFIED) return 'verified';
  if (status === BankVerificationStatusEnum.PENDING) return 'verifying';
  if (status === BankVerificationStatusEnum.FAILED) return 'failed';
  if (rowVerdict === 'FAILED') return 'failed';
  if (status === BankVerificationStatusEnum.NOT_INITIATED) return 'not_started';
  return 'verifying';
}

export function bankVerificationRecovery(
  failureCode: BankAccountVerificationFailureCode | null | undefined,
): 'edit_or_add' | 'add_only' {
  const editCannotHelp =
    failureCode === 'NAME_MATCH_FAILED' || failureCode === 'ATTEMPTS_EXCEEDED';
  return editCannotHelp ? 'add_only' : 'edit_or_add';
}

export function canEditBankAccount(
  state: BankVerificationUiState,
  failureCode?: BankAccountVerificationFailureCode | null,
): boolean {
  if (state === 'verified') return false;
  return bankVerificationRecovery(failureCode) === 'edit_or_add';
}

export function bankVerificationMessage(
  account: Pick<BankAccountResponseDto, 'verification'> | null | undefined,
): string | undefined {
  const verdict = account?.verification;
  if (verdict?.status !== 'FAILED') return undefined;
  return verdict.message?.trim() || undefined;
}

export function isBankVerdictDetailPending(
  state: BankVerificationUiState,
  account: Pick<BankAccountResponseDto, 'verification'> | null | undefined,
): boolean {
  return state === 'failed' && account?.verification?.status !== 'FAILED';
}

export function readBankAccountNotVerifiedError(
  error: unknown,
): BankAccountNotVerifiedErrorBody | null {
  if (!(error instanceof ApiError) || error.status !== 400) return null;
  const data = error.data as
    Partial<BankAccountNotVerifiedErrorBody> | null | undefined;
  if (data?.error !== BANK_ACCOUNT_NOT_VERIFIED_ERROR || !data.verification) {
    return null;
  }
  return {
    error: data.error,
    message: data.message ?? '',
    bankAccountId: data.bankAccountId ?? '',
    verification: data.verification,
  };
}
