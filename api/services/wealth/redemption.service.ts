import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  RedemptionInfoResponse,
  TriggerRedemptionPayload,
  TriggerRedemptionResponse,
  VerifyRedemptionConsentOtpPayload,
  VerifyRedemptionConsentOtpResponse,
} from '@/api/types/wealth';
import { wealthGet, wealthPath, wealthPost } from './wealth-http';

function normalizeRedemptionInfo(raw: unknown): RedemptionInfoResponse {
  if (!Array.isArray(raw)) {
    throw new Error('Invalid redemption info response');
  }

  return raw.map((item) => {
    if (!item || typeof item !== 'object') {
      throw new Error('Invalid redemption info item');
    }
    const record = item as Record<string, unknown>;
    const fundId =
      typeof record.fundId === 'string' ? record.fundId.trim() : '';
    const maxRedemptionAmount = Number(record.maxRedemptionAmount);
    if (!fundId || !Number.isFinite(maxRedemptionAmount)) {
      throw new Error('Invalid redemption info item');
    }
    return { fundId, maxRedemptionAmount };
  });
}

export function getRedemptionInfoApi(
  config?: CustomAxiosRequestConfig,
): Promise<RedemptionInfoResponse> {
  return wealthGet<unknown>(wealthPath('/redemption/info'), config).then(
    normalizeRedemptionInfo,
  );
}

export function triggerRedemptionApi(
  payload: TriggerRedemptionPayload,
): Promise<TriggerRedemptionResponse> {
  return wealthPost<TriggerRedemptionResponse, TriggerRedemptionPayload>(
    wealthPath('/redemptions/consent/trigger'),
    payload,
  );
}

export function verifyRedemptionConsentOtpApi(
  payload: VerifyRedemptionConsentOtpPayload,
): Promise<VerifyRedemptionConsentOtpResponse> {
  return wealthPost<
    VerifyRedemptionConsentOtpResponse,
    VerifyRedemptionConsentOtpPayload
  >(wealthPath('/redemptions/consent/verify'), payload);
}
