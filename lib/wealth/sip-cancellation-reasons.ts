import type { SipCancellationReasonsResponse } from '@/api/types/wealth';

/** Matches the backend catalogue; used when it is unavailable or invalid. */
export const FALLBACK_SIP_CANCELLATION_REASONS: SipCancellationReasonsResponse =
  {
    reasons: [
      {
        code: 'amount_not_available',
        label: 'I need money for other things',
        requiresCustomReason: false,
      },
      {
        code: 'start_new_sip',
        label: 'I want to start a new SIP',
        requiresCustomReason: false,
      },
      {
        code: 'investment_or_withdrawal_delay',
        label: 'It takes too long to invest or withdraw my money',
        requiresCustomReason: false,
      },
      {
        code: 'app_or_trust_issue',
        label: 'App issue or trust issue',
        requiresCustomReason: false,
      },
      {
        code: 'custom_reason',
        label: 'Other',
        allowsCustomReason: true,
        requiresCustomReason: false,
      },
    ],
    customReasonMaxLength: 255,
  };

export function resolveSipCancellationReasons(
  response: SipCancellationReasonsResponse | undefined,
): SipCancellationReasonsResponse {
  if (
    !response ||
    !Array.isArray(response.reasons) ||
    response.reasons.length === 0 ||
    !response.reasons.every(
      (reason) =>
        reason &&
        typeof reason.code === 'string' &&
        reason.code.trim().length > 0 &&
        typeof reason.label === 'string' &&
        reason.label.trim().length > 0 &&
        typeof reason.requiresCustomReason === 'boolean',
    ) ||
    !Number.isInteger(response.customReasonMaxLength) ||
    response.customReasonMaxLength <= 0
  ) {
    return FALLBACK_SIP_CANCELLATION_REASONS;
  }
  return response;
}

/** Match the backend's sanitisation before validating or submitting free text. */
export function normalizeCustomReason(raw: string, maxLength: number): string {
  return raw
    .replace(/\p{C}/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function customReasonError(
  raw: string,
  maxLength: number,
): string | undefined {
  const reason = normalizeCustomReason(raw, maxLength);
  if (!reason) return 'Tell us why you are stopping';
  if (!/[\p{L}\p{N}]/u.test(reason)) return 'Use at least one letter or number';
  return undefined;
}
