export interface BankFetchPollingOwnership {
  enabled: boolean;
  hydrated: boolean;
  sessionActive: boolean;
  transactionId: string | null;
  settledTransactionId: string | null;
}

/** Exactly one visible owner may poll one live, unsettled transaction. */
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

/** Cached/provider status is usable only for the persisted live attempt. */
export function isBankFetchStatusForTransaction(
  transactionId: string | null | undefined,
  responseTransactionId: string | null | undefined,
): boolean {
  return Boolean(
    transactionId &&
    responseTransactionId &&
    transactionId === responseTransactionId,
  );
}
