import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  CancelInvestmentOrderPayload,
  CancelInvestmentOrderResponse,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  MandateUrlResponse,
  PaymentStatusResponse,
  PaymentUrlResponse,
  RateInvestmentOrderPayload,
  SipCancellationReasonsResponse,
  TriggerSipConsentOtpPayload,
  TriggerSipConsentOtpResponse,
  UpsertInvestmentOrderPayload,
  UpsertInvestmentOrderResponse,
  VerifySipConsentOtpPayload,
  VerifySipConsentOtpResponse,
} from '@/api/types/wealth';
import { pickMandateUrl, readMandateLink } from '@/lib/wealth/mandate-url';
import {
  normalizeInvestmentOrderDetailsResponse,
  normalizeInvestmentOrderListResponse,
  normalizeUpsertInvestmentOrderResponse,
} from './normalizers';
import { investmentOrderPath, wealthGet, wealthPost } from './wealth-http';

export async function getAllSipsApi(
  config?: CustomAxiosRequestConfig,
): Promise<InvestmentOrderListResponse> {
  const response = await wealthGet<unknown>(investmentOrderPath(), config);
  return normalizeInvestmentOrderListResponse(response);
}

export async function getSipDetailsApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<InvestmentOrderDetailsResponse> {
  const response = await wealthGet<unknown>(
    investmentOrderPath(`/${investmentOrderId}`),
    // 404 = the order is gone; routing and payment flows treat it as a state.
    { unreportedStatuses: [404], ...config },
  );
  return normalizeInvestmentOrderDetailsResponse(response);
}

export async function upsertSipApi(
  payload: UpsertInvestmentOrderPayload,
): Promise<UpsertInvestmentOrderResponse> {
  const response = await wealthPost<
    Record<string, unknown>,
    UpsertInvestmentOrderPayload
  >(investmentOrderPath(), payload);

  return normalizeUpsertInvestmentOrderResponse(response);
}

export function triggerSipConsentOtpApi(
  investmentOrderId: string,
  payload: TriggerSipConsentOtpPayload,
): Promise<TriggerSipConsentOtpResponse> {
  return wealthPost<TriggerSipConsentOtpResponse, TriggerSipConsentOtpPayload>(
    investmentOrderPath(`/${investmentOrderId}/consent/otp-trigger`),
    payload,
  );
}

export function verifySipConsentOtpApi(
  investmentOrderId: string,
  payload: VerifySipConsentOtpPayload,
): Promise<VerifySipConsentOtpResponse> {
  return wealthPost<VerifySipConsentOtpResponse, VerifySipConsentOtpPayload>(
    investmentOrderPath(`/${investmentOrderId}/consent/verify`),
    payload,
    { unreportedStatuses: [400] },
  );
}

export async function getMandateUrlApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<MandateUrlResponse> {
  const body = await wealthGet<unknown>(
    investmentOrderPath(`/${investmentOrderId}/mandate/url`),
    { ...config, rateLimitReplay: 'never' },
  );
  return { link: readMandateLink(body), rawUrl: pickMandateUrl(body) };
}

export function getMandateStatusApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<MandateStatusResponse> {
  // 404 = "mandate not found" for this order: a state, not a fault.
  return wealthGet<MandateStatusResponse>(
    investmentOrderPath(`/${investmentOrderId}/mandate/status`),
    { expectedStatuses: [404], ...config },
  );
}

export function getPaymentStatusApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<PaymentStatusResponse> {
  return wealthGet<PaymentStatusResponse>(
    investmentOrderPath(`/${investmentOrderId}/payment-status`),
    { unreportedStatuses: [404], ...config },
  );
}

export function getPaymentUrlApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<PaymentUrlResponse> {
  return wealthGet<PaymentUrlResponse>(
    investmentOrderPath(`/${investmentOrderId}/payment-url`),
    { ...config, rateLimitReplay: 'never' },
  );
}

export function getSipCancellationReasonsApi(
  config?: CustomAxiosRequestConfig,
): Promise<SipCancellationReasonsResponse> {
  return wealthGet<SipCancellationReasonsResponse>(
    investmentOrderPath('/cancellation-reasons'),
    config,
  );
}

export function cancelSipApi(
  investmentOrderId: string,
  payload?: CancelInvestmentOrderPayload,
): Promise<CancelInvestmentOrderResponse> {
  return wealthPost<
    CancelInvestmentOrderResponse,
    CancelInvestmentOrderPayload
  >(investmentOrderPath(`/${investmentOrderId}/cancel`), payload);
}

export function rateSipApi(
  investmentOrderId: string,
  payload: RateInvestmentOrderPayload,
): Promise<void> {
  return wealthPost<void, RateInvestmentOrderPayload>(
    investmentOrderPath(`/${investmentOrderId}/rating`),
    payload,
  );
}

export async function discardInvestmentOrderApi(
  investmentOrderId: string,
): Promise<{ success: boolean; message?: string }> {
  const response = await wealthPost<{ success: boolean; message?: string }>(
    investmentOrderPath(
      '/' + encodeURIComponent(investmentOrderId) + '/discard',
    ),
  );
  if (response.success !== true) {
    throw new Error('Investment order could not be discarded');
  }
  return response;
}
