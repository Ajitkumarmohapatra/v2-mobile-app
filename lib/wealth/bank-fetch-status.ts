import type {
  BankFetchStatus,
  BankFetchStatusResponseDto,
} from '@/api/types/user.types';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';

export function isRpdBankFetchEnabled(): boolean {
  return ConfigService.getBool(CONFIG_KEYS.rpdBankFetchEnabled, true);
}

export type BankFetchFailureStatus = Exclude<
  BankFetchStatus,
  'CREATED' | 'SUCCESS'
>;

/**
 * What one status read means for the attempt.
 *
 * `SUCCESS` is the ₹1 pull; the account it fetched is saved by core-server's
 * RPD listener a moment later, so a success whose `bankAccountId` is still
 * null is not settled yet — the next read carries the id. A server that
 * predates the `bankAccount` field never reports the id at all, so its
 * success settles at once (`saved_unknown`) rather than polling to the deadline.
 */
export type BankFetchSettlement =
  | { kind: 'pending' }
  | { kind: 'row_pending' }
  | { kind: 'saved'; bankAccountId: string }
  | { kind: 'saved_unknown' } // SUCCESS from a server that does not report the saved account
  | { kind: 'failure'; status: BankFetchFailureStatus };

export function resolveBankFetchSettlement(
  response: Pick<BankFetchStatusResponseDto, 'status' | 'bankAccount'>,
): BankFetchSettlement {
  if (response.status === 'CREATED') return { kind: 'pending' };
  if (response.status !== 'SUCCESS') {
    return { kind: 'failure', status: response.status };
  }
  if (response.bankAccount === undefined) return { kind: 'saved_unknown' };
  const bankAccountId = response.bankAccount?.bankAccountId?.trim();
  return bankAccountId
    ? { kind: 'saved', bankAccountId }
    : { kind: 'row_pending' };
}

const openedThisRun = new Set<string>();

export function noteBankFetchOpened(transactionId: string | null): void {
  if (transactionId) openedThisRun.add(transactionId);
}

export function wasBankFetchOpenedThisRun(
  transactionId: string | null,
): boolean {
  return Boolean(transactionId && openedThisRun.has(transactionId));
}

export interface BankFetchPollingOwnership {
  enabled: boolean;
  hydrated: boolean;
  sessionActive: boolean;
  transactionId: string | null;
  settledTransactionId: string | null;
}

export function shouldPollBankFetchStatus(
  state: BankFetchPollingOwnership,
): boolean {
  return (
    state.enabled &&
    state.hydrated &&
    state.sessionActive &&
    Boolean(state.transactionId) &&
    state.transactionId !== state.settledTransactionId
  );
}

export type BankFetchStatusReading =
  | { kind: 'idle' }
  | { kind: 'apply'; response: BankFetchStatusResponseDto }
  | {
      kind: 'adopt';
      transactionId: string;
      response: BankFetchStatusResponseDto;
    };

export function readBankFetchStatusResponse(input: {
  sessionTransactionId: string | null | undefined;
  response: BankFetchStatusResponseDto | undefined;
}): BankFetchStatusReading {
  const sessionId = input.sessionTransactionId?.trim();
  const responseId = input.response?.transactionId?.trim();
  if (!sessionId || !responseId || !input.response?.status) {
    return { kind: 'idle' };
  }
  if (sessionId === responseId) {
    return { kind: 'apply', response: input.response };
  }
  return {
    kind: 'adopt',
    transactionId: responseId,
    response: input.response,
  };
}

export const BANK_FETCH_ADOPTION_GRACE_MS = 10_000;

export function canAdoptBankFetchTransaction(input: {
  candidateTransactionId: string;
  sessionStartedAt: number | null | undefined;
  sessionConfirmed: boolean;
  isSettled: (transactionId: string) => boolean;
  now?: number;
}): boolean {
  const candidate = input.candidateTransactionId.trim();
  if (!candidate) return false;
  if (input.isSettled(candidate)) return false;
  if (input.sessionConfirmed) return true;
  if (input.sessionStartedAt == null) return true;
  const now = input.now ?? Date.now();
  return now - input.sessionStartedAt >= BANK_FETCH_ADOPTION_GRACE_MS;
}

export function classifyBankFetchPollError(
  status: number | null | undefined,
): 'no_attempt' | 'unreadable' {
  return status === 404 ? 'no_attempt' : 'unreadable';
}
