import { AppRoute } from '@/lib/routes';

export function resolvePostBankSelectionRoute(
  isSip: boolean | null | undefined,
):
  | AppRoute.SipBankAccountMandate
  | AppRoute.WealthAdditionalDetailsAddress
  | null {
  if (typeof isSip !== 'boolean') return null;
  return isSip
    ? AppRoute.SipBankAccountMandate
    : AppRoute.WealthAdditionalDetailsAddress;
}

export interface SipBankSelectionCtaInput {
  selectedId: string;
  selectedVerified: boolean;
  /** False only while no order is named at all; see `destinationUnresolvable`. */
  orderRequired: boolean;
  /** Initial hydration only; background refreshes with data are non-blocking. */
  initialOrderLoading: boolean;
  orderLoaded: boolean;
  selectionBlocked: boolean;
  /** Only the investment-order bank-link mutation owns submit loading. */
  upsertPending: boolean;
  /** The selected account's verification is still genuinely running. */
  verificationPending: boolean;
  /** The screen is still reading the order, mandate or account list. */
  screenLoading: boolean;
  /**
   * No order to read the next screen off, so there is no destination to
   * continue to. Disabled rather than silently inert: a CTA that accepts a tap
   * and does nothing reads as a broken app.
   */
  destinationUnresolvable: boolean;
}

export interface SipBankSelectionCtaState {
  disabled: boolean;
  submitting: boolean;
  /**
   * Work is actually in flight, so the CTA spins rather than sitting dead.
   *
   * Only true while something is genuinely running: a stalled, failed or
   * unreadable verification is over, and a spinner over it would promise
   * progress that will never arrive.
   */
  busy: boolean;
}

export interface SipBankSelectionOrderStateInput {
  orderRequired: boolean;
  orderError: boolean;
  orderLoaded: boolean;
}

/** A failed background refresh must not replace an already loaded order. */
export function isSipBankSelectionOrderFailure(
  input: SipBankSelectionOrderStateInput,
): boolean {
  return input.orderRequired && input.orderError && !input.orderLoaded;
}

export interface SipBankSelectionCtaLabelInput {
  submitting: boolean;
  /** The screen is still reading what it needs to say anything true. */
  loading: boolean;
  /** The order this screen needs could not be read. */
  orderFailed: boolean;
  hasAccounts: boolean;
  /** A ₹1 UPI check is still running. */
  bankFetchWaiting: boolean;
  /** The user returned from the UPI app without completing the ₹1 request. */
  bankFetchUnconfirmed: boolean;
  selectedId: string;
  verified: boolean;
  failed: boolean;
  unreadable: boolean;
  unavailable: boolean;
  stalled: boolean;
}

/**
 * What the primary CTA says.
 *
 * The label is the only thing on the screen that explains why the button is
 * disabled, so it must never describe work that is not happening: "Verification
 * in progress" against an empty list, an unreadable order or an abandoned ₹1
 * check is what left users staring at a dead button with nothing to act on.
 */
export function resolveSipBankSelectionCtaLabel(
  input: SipBankSelectionCtaLabelInput,
): string {
  if (input.submitting) return 'Checking account…';
  if (input.loading) return 'Loading your accounts…';
  if (input.orderFailed) return 'Retry to continue';
  if (!input.hasAccounts) {
    if (input.bankFetchWaiting) return 'Waiting for your ₹1 approval';
    if (input.bankFetchUnconfirmed) return 'Bank check not completed';
    return 'Add a bank account';
  }
  if (!input.selectedId) return 'Select a bank account';
  if (input.verified) return 'Continue';
  if (input.failed) return 'Verification failed';
  if (input.unreadable || input.unavailable) return 'Verification unavailable';
  if (input.stalled) return 'Still verifying';
  return 'Verification in progress';
}

/** Keep unrelated bank-fetch and verification polling out of the SIP CTA. */
export function resolveSipBankSelectionCtaState(
  input: SipBankSelectionCtaInput,
): SipBankSelectionCtaState {
  const submitting = input.upsertPending;
  const requiredOrderUnavailable =
    input.orderRequired && (input.initialOrderLoading || !input.orderLoaded);

  return {
    disabled:
      !input.selectedId ||
      !input.selectedVerified ||
      requiredOrderUnavailable ||
      input.selectionBlocked ||
      input.destinationUnresolvable ||
      submitting,
    submitting,
    busy:
      submitting ||
      input.screenLoading ||
      requiredOrderUnavailable ||
      (input.verificationPending && !input.selectionBlocked),
  };
}
