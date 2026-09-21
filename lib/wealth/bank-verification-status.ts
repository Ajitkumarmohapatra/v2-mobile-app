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

/**
 * Resolve the one state a screen should render for an account.
 *
 * Two sources, in this order:
 *
 * 1. The row itself (`isVerified`, `verification.status`) — core-server sets
 *    both from the investing partner's verdict and reconciles them on every
 *    read, so a VERIFIED row is verified everywhere.
 * 2. The verification-log endpoint (`status`) — the only thing that can tell
 *    "a run is in flight" (`PENDING`) from "nothing has ever run"
 *    (`NOT_INITIATED`). A PENDING log outranks a FAILED row: the user has just
 *    asked for a re-check and the row keeps its old failure until it settles.
 */
export function bankVerificationUiState(
  account:
    | Pick<BankAccountResponseDto, 'isVerified' | 'verification'>
    | null
    | undefined,
  status: BankVerificationStatus | null | undefined,
): BankVerificationUiState {
  const rowVerdict = account?.verification?.status;
  if (account?.isVerified || rowVerdict === 'VERIFIED') return 'verified';
  const rowFailed = rowVerdict === 'FAILED';
  switch (status) {
    case BankVerificationStatusEnum.VERIFIED:
      return 'verified';
    case BankVerificationStatusEnum.PENDING:
      return 'verifying';
    case BankVerificationStatusEnum.FAILED:
      return 'failed';
    case BankVerificationStatusEnum.NOT_INITIATED:
      return rowFailed ? 'failed' : 'not_started';
    default:
      // Status not read yet — the row's own failure is still a verdict; an
      // absent one is not, so never claim a verdict we do not have.
      return rowFailed ? 'failed' : 'verifying';
  }
}

/**
 * What a rejected account can still do.
 *
 * - `NAME_MISMATCH` — the bank reports a different holder. Re-typing the name
 *   changes nothing the bank reports, so the only way forward is an account in
 *   the user's own name.
 * - `ATTEMPTS_EXCEEDED` — core-server says this account can no longer be
 *   verified at all.
 * - `BANK_REJECTED` / none — the details may simply be wrong; an edit resets
 *   verification and re-runs it.
 */
export function bankVerificationRecovery(
  failureCode: BankAccountVerificationFailureCode | null | undefined,
): 'edit_or_add' | 'add_only' {
  return failureCode === 'NAME_MISMATCH' || failureCode === 'ATTEMPTS_EXCEEDED'
    ? 'add_only'
    : 'edit_or_add';
}

/**
 * True when core-server will accept an edit of this account *and* an edit can
 * help.
 *
 * `POST /users/bank-accounts/:id` 400s with "already verified and cannot be
 * edited" once a verified log exists, so a verified account offers no edit.
 */
export function canEditBankAccount(
  state: BankVerificationUiState,
  failureCode?: BankAccountVerificationFailureCode | null,
): boolean {
  return (
    state !== 'verified' &&
    bankVerificationRecovery(failureCode) === 'edit_or_add'
  );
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

/**
 * The copy to show for an account that is not verified.
 *
 * The row's `verification.message` is core-server's own user-facing text
 * (it names both the PAN and bank-side holder for a mismatch) and is shown as
 * is. Log `remarks` are a fallback and stay sanitised.
 */
export function bankVerificationMessage(
  account: Pick<BankAccountResponseDto, 'verification'> | null | undefined,
  remarks: string | null | undefined,
): string | undefined {
  const verdict = account?.verification;
  if (verdict?.status === 'FAILED') {
    const message = verdict.message?.trim();
    if (message) return message;
  }
  return sanitizeVerificationRemarks(remarks);
}

/**
 * The 400 core-server returns when an investing action names a bank that the
 * investing partner has not verified. Anything else is null.
 */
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
