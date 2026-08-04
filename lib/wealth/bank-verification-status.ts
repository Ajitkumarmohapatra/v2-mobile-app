import {
  BankVerificationStatusEnum,
  type BankAccountResponseDto,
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
 * The account row wins when it already says verified: core-server reconciles
 * `isVerified` from the verification log on every read, and the ₹1 UPI fetch
 * creates the row already verified without ever writing a WEALTH log — so for
 * those accounts the status endpoint legitimately reads `NOT_INITIATED`.
 */
export function bankVerificationUiState(
  account: Pick<BankAccountResponseDto, 'isVerified'> | null | undefined,
  status: BankVerificationStatus | null | undefined,
): BankVerificationUiState {
  if (account?.isVerified) return 'verified';
  switch (status) {
    case BankVerificationStatusEnum.VERIFIED:
      return 'verified';
    case BankVerificationStatusEnum.FAILED:
      return 'failed';
    case BankVerificationStatusEnum.PENDING:
      return 'verifying';
    case BankVerificationStatusEnum.NOT_INITIATED:
      return 'not_started';
    default:
      // Status not read yet — never claim a verdict we do not have.
      return 'verifying';
  }
}

/**
 * True when core-server will accept an edit of this account.
 *
 * `POST /users/bank-accounts/:id` 400s with "already verified and cannot be
 * edited" once a verified log exists, so a verified account offers no edit.
 */
export function canEditBankAccount(state: BankVerificationUiState): boolean {
  return state !== 'verified';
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
