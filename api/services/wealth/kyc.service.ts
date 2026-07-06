import type {
  AdditionalDetailsEvaluationResponse,
  EvaluateKycResponse,
  InitWealthKycResponse,
  UploadSignatureBase64Payload,
  UploadSignatureResponse,
  WealthKycRedirectResponse,
  WealthKycStatusResponse,
} from '@/api/types/wealth';

import {
  normalizeAdditionalDetailsEvaluationResponse,
  normalizeEvaluateKycResponse,
  normalizeWealthKycStatusResponse,
} from './wealth-evaluation-normalize';
import { wealthGet, wealthPath, wealthPost } from './wealth-http';

/**
 * Signup/details owns investor readiness pre-verification because backend now
 * requires an explicit PAN payload. KYC evaluation reads backend state directly.
 */
export async function evaluateKycApi(): Promise<EvaluateKycResponse> {
  return wealthGet<unknown>(wealthPath('/kyc/evaluation')).then(
    normalizeEvaluateKycResponse,
  );
}

export function evaluateAdditionalDetailsApi(): Promise<AdditionalDetailsEvaluationResponse> {
  return wealthGet<unknown>(wealthPath('/additional-details/evaluation')).then(
    normalizeAdditionalDetailsEvaluationResponse,
  );
}

export function initWealthKycApi(): Promise<InitWealthKycResponse> {
  return wealthPost<InitWealthKycResponse>(wealthPath('/kyc/initiation'));
}

export function getWealthKycStatusApi(): Promise<WealthKycStatusResponse> {
  return wealthGet<unknown>(wealthPath('/kyc/status')).then(
    normalizeWealthKycStatusResponse,
  );
}

export function startWealthKycIdentityVerificationApi(): Promise<WealthKycRedirectResponse> {
  return wealthPost<WealthKycRedirectResponse>(
    wealthPath('/kyc/identity/verify'),
  );
}

export function uploadSignatureApi(
  payload: UploadSignatureBase64Payload,
): Promise<UploadSignatureResponse> {
  return wealthPost<UploadSignatureResponse, UploadSignatureBase64Payload>(
    wealthPath('/kyc/signature'),
    payload,
  );
}
