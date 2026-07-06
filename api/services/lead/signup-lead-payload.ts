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

export function buildSignupLeadPayload({
  mobile,
  referralCode,
  utm,
  source,
  productInterest,
}: {
  mobile: string;
  referralCode: string;
  utm: UTMParams | null | undefined;
  source?: string | null;
  productInterest?: string | null;
}): CreateLeadApiRequest {
  const trimmedRef = referralCode.trim();
  const payload: CreateLeadApiRequest = {
    mobile: normalizeSignupLeadMobile(mobile),
  };
  const utmSource = utm?.gclid ? 'google ads' : utm?.utmSource;
  const utmCampaign = utm?.gclid ?? utm?.utmCampaign;
  const resolvedSource = utm?.gclid ? 'google ads' : source;

  if (trimmedRef) payload.referralCode = trimmedRef;
  if (utm?.utmMedium !== undefined) payload.utm_medium = utm.utmMedium;
  if (utm?.utmId !== undefined) payload.utm_id = utm.utmId;
  if (utm?.utmContent !== undefined) payload.utm_content = utm.utmContent;
  if (utmSource !== undefined) payload.utm_source = utmSource;
  if (utmCampaign !== undefined) payload.utm_campaign = utmCampaign;
  if (resolvedSource !== undefined) payload.source = resolvedSource;
  if (productInterest !== undefined) {
    payload.product_interest = productInterest;
  }

  return payload;
}
