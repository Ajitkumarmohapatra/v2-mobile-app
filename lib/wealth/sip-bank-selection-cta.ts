export interface SipBankSelectionCtaInput {
  selectedId: string;
  selectedVerified: boolean;
  /** False for the valid bank-only LAMF handoff. */
  orderRequired: boolean;
  /** Initial hydration only; background refreshes with data are non-blocking. */
  initialOrderLoading: boolean;
  orderLoaded: boolean;
  selectionBlocked: boolean;
  /** Only the investment-order bank-link mutation owns submit loading. */
  upsertPending: boolean;
}

export interface SipBankSelectionCtaState {
  disabled: boolean;
  submitting: boolean;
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
      submitting,
    submitting,
  };
}
