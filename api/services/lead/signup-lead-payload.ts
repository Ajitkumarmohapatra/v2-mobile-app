import type { CreateLeadApiRequest, UTMParams } from '@/api/types/lead.types';

const INDIAN_MOBILE_PATTERN = /^[6-9]\d{9}$/;
const INDIA_COUNTRY_CODE = '91';
const MASKED_MOBILE_PATTERN = /[*xX]/;
const LEAD_MOBILE_ERROR =
  'Lead mobile must be an unmasked 10-digit mobile number.';

export function normalizeSignupLeadMobile(mobile: string): string {
  const trimmed = mobile.trim();

  if (MASKED_MOBILE_PATTERN.test(trimmed)) {
    throw new Error(LEAD_MOBILE_ERROR);
  }

  const digits = trimmed.replace(/\D/g, '');
  const normalized =
    digits.length === 12 && digits.startsWith(INDIA_COUNTRY_CODE)
      ? digits.slice(2)
      : digits.length === 11 && digits.startsWith('0')
        ? digits.slice(1)
        : digits;

  if (!INDIAN_MOBILE_PATTERN.test(normalized)) {
    throw new Error(LEAD_MOBILE_ERROR);
  }

  return normalized;
}

/**
 * The `POST /api/v1/leads` body.
 *
 * The UTM object is forwarded verbatim, under the key names the backend
 * classifier reads. Two rules this has been got wrong before and must keep:
 *
 * - `gclid` / `gbraid` / `wbraid` keep their own names. Renaming `gclid` to
 *   `utmCampaign` hides it from the classifier and breaks Google attribution.
 * - `source` is not sent. The backend derives it from the attribution it
 *   resolves; a client-side "google ads" guess overwrites the real answer.
 *
 * The raw install referrer travels separately via `captureInstallReferrerApi` —
 * this payload is the parsed fallback, not the source of truth.
 */
export function buildSignupLeadPayload({
  mobile,
  referralCode,
  utm,
  productInterest,
}: {
  mobile: string;
  referralCode: string;
  utm: UTMParams | null | undefined;
  productInterest?: string | null;
}): CreateLeadApiRequest {
  const trimmedRef = referralCode.trim();
  const payload: CreateLeadApiRequest = {
    mobile: normalizeSignupLeadMobile(mobile),
  };
  const resolvedUtm: UTMParams = { ...(utm ?? {}) };

  if (trimmedRef) payload.referralCode = trimmedRef;
  if (Object.keys(resolvedUtm).length > 0) payload.utm = resolvedUtm;
  if (productInterest !== undefined) {
    payload.productInterest = productInterest;
  }

  return payload;
}
