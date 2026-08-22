import { WealthCancellationCode } from '@/api/types/wealth';

export interface SipCancellationReasonOption {
  code: WealthCancellationCode;
  label: string;
}

/**
 * Why a SIP is being cancelled, in the words the user picks from.
 *
 * Every code core-server accepts is offered. It forwards whichever one it is
 * given straight to the fund house, so a code the app hides is a reason the
 * AMC never hears. Order is by how often we expect it, with `Other` last —
 * it is the only option that asks the user to type.
 */
export const SIP_CANCELLATION_REASONS: readonly SipCancellationReasonOption[] =
  [
    {
      code: WealthCancellationCode.AMOUNT_NOT_AVAILABLE,
      label: "I can't set aside this amount right now",
    },
    {
      code: WealthCancellationCode.INVEST_LATER,
      label: 'I want to start investing again later',
    },
    {
      code: WealthCancellationCode.INVESTMENT_RETURNS_NOT_AS_EXPECTED,
      label: "Returns aren't what I expected",
    },
    {
      code: WealthCancellationCode.SWITCH_TO_OTHER_SCHEME,
      label: "I'm switching to another fund",
    },
    {
      code: WealthCancellationCode.INVESTMENT_GOAL_COMPLETE,
      label: "I've reached my investment goal",
    },
    {
      code: WealthCancellationCode.EXIT_LOAD_NOT_AS_EXPECTED,
      label: "Exit load isn't what I expected",
    },
    {
      code: WealthCancellationCode.FUND_MANAGER_CHANGED,
      label: 'The fund manager changed',
    },
    {
      code: WealthCancellationCode.MANDATE_NOT_READY,
      label: "My bank mandate isn't working",
    },
    {
      code: WealthCancellationCode.CUSTOMER_SUPPORT_NOT_SATISFACTORY,
      label: "BlinkMoney's support wasn't helpful",
    },
    {
      code: WealthCancellationCode.AMC_SUPPORT_NOT_SATISFACTORY,
      label: "The fund house's support wasn't helpful",
    },
    {
      code: WealthCancellationCode.CUSTOM_REASON,
      label: 'Other',
    },
  ];

/**
 * How much free text the field takes.
 *
 * Core-server truncates at 255; the shorter cap is a UI decision, so it lives
 * here rather than being read off the backend's own limit.
 */
export const CUSTOM_REASON_MAX_LENGTH = 100;

/** Core-server collapses whitespace and trims before validating. Match it. */
export function normalizeCustomReason(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, CUSTOM_REASON_MAX_LENGTH);
}

/**
 * The message for a reason core-server would reject, or undefined when it
 * would accept it.
 *
 * `customReason must contain at least one letter or number` is the backend's
 * own rule. Failing it here saves a round trip that comes back as a bare 400
 * with nothing on screen to act on.
 */
export function customReasonError(raw: string): string | undefined {
  const reason = normalizeCustomReason(raw);
  if (!reason) return 'Tell us why you are cancelling';
  if (!/[\p{L}\p{N}]/u.test(reason)) return 'Use at least one letter or number';
  return undefined;
}
