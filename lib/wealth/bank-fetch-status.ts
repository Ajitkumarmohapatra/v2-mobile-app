/**
 * How long an attempt may stay "in progress" after the user is back from the
 * UPI hand-off.
 *
 * Long enough for a few status polls to land — an approval given right before
 * the switch back still resolves on its own — and short enough that an
 * abandoned attempt turns into something the user can act on straight away.
 */
export const BANK_FETCH_RETURN_GRACE_MS = 12_000;

/**
 * The user came back without a verdict and the grace window is spent.
 *
 * This is the signal that the ₹1 approval was very likely never completed, and
 * therefore that waiting longer is not a plan the user should be held to.
 */
export function hasBankFetchReturnLapsed(
  returnedAt: number | null | undefined,
  now: number = Date.now(),
): boolean {
  if (returnedAt == null) return false;
  return now - returnedAt >= BANK_FETCH_RETURN_GRACE_MS;
}

/**
 * Attempts whose UPI link this app run opened.
 *
 * Android routinely kills the app behind a custom tab and the UPI app on top of
 * it, and the attempt outlives that: it comes back from storage looking exactly
 * like one still being approved. Deliberately not persisted — that is the whole
 * point. A live attempt missing from this set was opened by a process that no
 * longer exists, which means the user has already come back from it.
 */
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
