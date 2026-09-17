import type {
  BankAccountResponseDto,
  BankFetchStatus,
} from '@/api/types/user.types';
import { CONFIG_KEYS, ConfigService } from '@/config/services/ConfigService';

export function isRpdBankFetchEnabled(): boolean {
  return ConfigService.getBool(CONFIG_KEYS.rpdBankFetchEnabled, true);
}

export function resolveBankFetchAccount(
  accounts: readonly BankAccountResponseDto[],
  baselineIds: readonly string[],
  allowExistingSelection = true,
):
  | { kind: 'verified'; account: BankAccountResponseDto }
  | { kind: 'select_existing' }
  | { kind: 'waiting' } {
  const newAccount = accounts.find(
    (account) => account.isVerified && !baselineIds.includes(account.id),
  );
  if (newAccount) return { kind: 'verified', account: newAccount };
  if (
    allowExistingSelection &&
    accounts.some(
      (account) => account.isVerified && baselineIds.includes(account.id),
    )
  ) {
    return { kind: 'select_existing' };
  }
  return { kind: 'waiting' };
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
  | { kind: 'apply'; status: BankFetchStatus }
  | { kind: 'adopt'; transactionId: string; status: BankFetchStatus };

export function readBankFetchStatusResponse(input: {
  sessionTransactionId: string | null | undefined;
  responseTransactionId: string | null | undefined;
  status: BankFetchStatus | undefined;
}): BankFetchStatusReading {
  const sessionId = input.sessionTransactionId?.trim();
  const responseId = input.responseTransactionId?.trim();
  if (!sessionId || !responseId || !input.status) return { kind: 'idle' };
  if (sessionId === responseId) {
    return { kind: 'apply', status: input.status };
  }
  return { kind: 'adopt', transactionId: responseId, status: input.status };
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
