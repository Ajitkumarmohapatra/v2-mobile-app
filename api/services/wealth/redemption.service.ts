import type {
  RedemptionInfoResponse,
  TriggerRedemptionPayload,
  TriggerRedemptionResponse,
  VerifyRedemptionConsentOtpPayload,
  VerifyRedemptionConsentOtpResponse,
} from '@/api/types/wealth';

import { wealthGet, wealthPath, wealthPost } from './wealth-http';

export function getRedemptionInfoApi(): Promise<RedemptionInfoResponse> {
  return wealthGet<RedemptionInfoResponse>(wealthPath('/redemption/info'));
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
