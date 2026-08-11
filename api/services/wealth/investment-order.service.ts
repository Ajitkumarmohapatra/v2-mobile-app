import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  CancelInvestmentOrderPayload,
  CancelInvestmentOrderResponse,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  MandateUrlResponse,
  PauseSipConfirmPayload,
  PauseSipConfirmResponse,
  PauseSipInitiateResponse,
  PaymentStatusResponse,
  PaymentUrlResponse,
  ResumeSipResponse,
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
  normalizeResumeSipResponse,
  normalizeUpsertInvestmentOrderResponse,
} from './normalizers';
import {
  investmentOrderPath,
  wealthGet,
  wealthPath,
  wealthPost,
} from './wealth-http';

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
    config,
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
  );
}

/**
 * Ask core-server for this order's AutoPay authorization link.
 *
 * `upsertMandate` returns the *existing* mandate while it is CREATED or
 * SUBMITTED and only re-authorises it, so re-asking never creates a second
 * mandate — but the token it hands back is single-use, so every open needs its
 * own call.
 *
 * The body is read through {@link readMandateLink} rather than off a single
 * `url` key: the link has arrived under several names and one level of envelope
 * across providers, and reading only `url` turned a link that was delivered into
 * a link the UI reported as missing.
 */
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
  return wealthGet<MandateStatusResponse>(
    investmentOrderPath(`/${investmentOrderId}/mandate/status`),
    config,
  );
}

export function getPaymentStatusApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<PaymentStatusResponse> {
  return wealthGet<PaymentStatusResponse>(
    investmentOrderPath(`/${investmentOrderId}/payment-status`),
    config,
  );
}

export function getPaymentUrlApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<PaymentUrlResponse> {
  return wealthGet<PaymentUrlResponse>(
    wealthPath(`/payment-url/${investmentOrderId}`),
    { ...config, rateLimitReplay: 'never' },
  );
}

export function pauseSipInitApi(
  investmentOrderId: string,
): Promise<PauseSipInitiateResponse> {
  return wealthPost<PauseSipInitiateResponse>(
    investmentOrderPath(`/${investmentOrderId}/pause/initiate`),
  );
}

export function pauseSipConfirmApi(
  investmentOrderId: string,
  payload: PauseSipConfirmPayload,
): Promise<PauseSipConfirmResponse> {
  return wealthPost<PauseSipConfirmResponse, PauseSipConfirmPayload>(
    investmentOrderPath(`/${investmentOrderId}/pause/confirm`),
    payload,
  );
}

export async function resumeSipApi(
  investmentOrderId: string,
): Promise<ResumeSipResponse> {
  const response = await wealthPost<Record<string, unknown>>(
    investmentOrderPath(`/${investmentOrderId}/resume`),
  );
  return normalizeResumeSipResponse(response);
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
