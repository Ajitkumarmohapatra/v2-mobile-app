import { ApiError } from '@/api/errors';
import {
  BANK_ACCOUNT_NOT_VERIFIED_ERROR,
  BankVerificationStatusEnum,
  type BankAccountNotVerifiedErrorBody,
  type BankAccountResponseDto,
  type BankAccountVerificationFailureCode,
  type BankVerificationStatus,
} from '@/api/types/user.types';

/**
 * Single source of truth for what a bank account's verification status means.
 *
 * Core-server exposes four values from
 * `GET /users/bank-accounts/:id/verification-status`:
 *
 * - `VERIFIED` / `FAILED` — terminal, written by the FP investor-readiness run.
 * - `PENDING` — a readiness run is in flight; it resolves on its own.
 * - `NOT_INITIATED` — the synthetic value returned when *no* verification log
 *   exists at all (`log?.status ?? 'NOT_INITIATED'`). Nothing is running, so
 *   this never resolves by waiting: the readiness run has to be asked for.
 *
 * Treating the last two as one "not verified yet" boolean is what left the
 * select screen polling a status that could never change.
 */
export type BankVerificationUiState =
  | 'verified'
  | 'verifying'
  | 'failed'
  /** No verification has ever been requested for this account. */
  | 'not_started';

/** Longest backend `remarks` we will surface verbatim. */
const MAX_REMARKS_LENGTH = 160;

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

/**
 * The selected account is the only verification poll owner.
 *
 * Other cards are bootstrapped once so their badges are useful, but a pending
 * account the user is not acting on must never keep a background interval
 * alive. Changing selection transfers ownership on the next render.
 */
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

/**
 * A failure reason from the backend is the most useful thing we can show, but
 * it is still untrusted text: only a short single-line reason passes through.
 */
export function sanitizeVerificationRemarks(
  remarks: string | null | undefined,
): string | undefined {
  const trimmed = remarks?.trim();
  if (!trimmed || trimmed.length > MAX_REMARKS_LENGTH) return undefined;
  return trimmed.replace(/\s+/g, ' ');
}

export function bankVerificationMessage(
  account: Pick<BankAccountResponseDto, 'verification'> | null | undefined,
  remarks: string | null | undefined,
): string | undefined {
  const verdict = account?.verification;
  const verdictMessage =
    verdict?.status === 'FAILED' ? verdict.message?.trim() : undefined;
  return verdictMessage || sanitizeVerificationRemarks(remarks);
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
