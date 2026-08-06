/** Every state in which the account list is replaced by something else. */
export type BankSelectTakeover =
  | 'order_unreadable'
  | 'order_closed'
  | 'mandate_bank_missing'
  | 'account_settling'
  | 'accounts_unreadable'
  | 'fetch_waiting'
  | 'fetch_unconfirmed'
  | 'no_accounts';

export type BankSelectState = 'loading' | BankSelectTakeover | 'accounts';

export interface BankSelectStateInput {
  /** The order or the account list is still doing its first read. */
  screenLoading: boolean;
  /** `GET /investment-order/:id` failed and produced nothing. */
  orderUnreadable: boolean;
  /** The order is `order_failed` / `order_cancelled`. */
  orderTerminal: boolean;
  /**
   * An **approved** mandate's account is absent from a list that has finished
   * loading — see {@link resolveLockedBankMissing}, which is the only supported
   * way to compute this.
   */
  lockedBankMissing: boolean;
  /** The account list itself failed to load. */
  accountsUnreadable: boolean;
  /** A ₹1 fetch reported success but no account row ever appeared. */
  settleFailed: boolean;
  /** A ₹1 UPI check is still running. */
  bankFetchWaiting: boolean;
  /** The user returned from the UPI app without completing the ₹1 request. */
  bankFetchUnconfirmed: boolean;
  /** No accounts, and nothing in flight that would produce one. */
  listEmpty: boolean;
  /** The list has at least one account to show. */
  hasAccounts: boolean;
}

export function resolveBankSelectState(
  input: BankSelectStateInput,
): BankSelectState {
  if (input.screenLoading) return 'loading';
  if (input.orderUnreadable) return 'order_unreadable';
  if (input.orderTerminal) return 'order_closed';
  if (input.lockedBankMissing) return 'mandate_bank_missing';
  if (input.settleFailed) return 'account_settling';
  if (input.accountsUnreadable) return 'accounts_unreadable';
  if (!input.hasAccounts && input.bankFetchWaiting) return 'fetch_waiting';
  if (!input.hasAccounts && input.bankFetchUnconfirmed) {
    return 'fetch_unconfirmed';
  }
  if (input.listEmpty) return 'no_accounts';
  return 'accounts';
}

export interface LockedBankMissingInput {
  /** The mandate is APPROVED, so this order's bank can no longer be moved. */
  mandateApproved: boolean;
  /** The order body has actually been read. */
  orderLoaded: boolean;
  /** The account list has actually been read. */
  accountsLoaded: boolean;
  /** `order.bankId` — the account the approved mandate was created against. */
  lockedBankId: string;
  /** Ids currently in the account list. */
  accountIds: readonly string[];
}

export function resolveLockedBankMissing(
  input: LockedBankMissingInput,
): boolean {
  if (!input.mandateApproved) return false;
  if (!input.orderLoaded || !input.accountsLoaded) return false;
  if (!input.lockedBankId) return true;
  return !input.accountIds.includes(input.lockedBankId);
}

export function isBankSelectionBlocked(input: {
  orderTerminal: boolean;
  lockedBankMissing: boolean;
}): boolean {
  return input.orderTerminal || input.lockedBankMissing;
}
