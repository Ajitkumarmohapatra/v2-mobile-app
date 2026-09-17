import type { CustomAxiosRequestConfig } from '@/api/client';
import { ApiError } from '@/api/errors';
import type {
  CancelInvestmentOrderPayload,
  CancelInvestmentOrderResponse,
  InvestmentOrderDetailsResponse,
  InvestmentOrderListResponse,
  MandateStatusResponse,
  MandateUrlResponse,
  PaymentStatusResponse,
  PaymentUrlResponse,
  TriggerSipConsentOtpPayload,
  TriggerSipConsentOtpResponse,
  UpsertInvestmentOrderPayload,
  UpsertInvestmentOrderResponse,
  VerifySipConsentOtpPayload,
  VerifySipConsentOtpResponse,
} from '@/api/types/wealth';
import { pickMandateUrl, readMandateLink } from '@/lib/wealth/mandate-url';
import {
  getGrowFixture,
  growFixtureMandateStatus,
  growFixtureOrderDetails,
  growFixtureResponse,
} from './grow-dashboard.fixture';
import {
  normalizeInvestmentOrderDetailsResponse,
  normalizeInvestmentOrderListResponse,
  normalizeUpsertInvestmentOrderResponse,
} from './normalizers';
import { investmentOrderPath, wealthGet, wealthPost } from './wealth-http';

export async function getAllSipsApi(
  config?: CustomAxiosRequestConfig,
): Promise<InvestmentOrderListResponse> {
  const fixture = getGrowFixture();
  const response = fixture
    ? await growFixtureResponse(fixture.orders, config?.signal)
    : await wealthGet<unknown>(investmentOrderPath(), config);
  return normalizeInvestmentOrderListResponse(response);
}

export async function getSipDetailsApi(
  investmentOrderId: string,
  config?: CustomAxiosRequestConfig,
): Promise<InvestmentOrderDetailsResponse> {
  const fixture = getGrowFixture();
  if (fixture) {
    const details = growFixtureOrderDetails(fixture, investmentOrderId);
    if (!details) {
      throw new ApiError(
        'Investment order not found',
        404,
        undefined,
        'NOT_FOUND',
      );
    }
    return normalizeInvestmentOrderDetailsResponse(
      await growFixtureResponse(details, config?.signal),
    );
  }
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
  const fixture = getGrowFixture();
  if (fixture) {
    const status = growFixtureMandateStatus(fixture, investmentOrderId);
    if (!status) {
      return Promise.reject(
        new ApiError('mandate not found', 404, undefined, 'NOT_FOUND'),
      );
    }
    return growFixtureResponse(status as MandateStatusResponse, config?.signal);
  }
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
    investmentOrderPath(`/${investmentOrderId}/payment-url`),
    { ...config, rateLimitReplay: 'never' },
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
