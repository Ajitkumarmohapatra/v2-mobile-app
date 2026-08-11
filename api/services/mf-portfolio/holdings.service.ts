import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  FetchStepResponseDto,
  GetPortfolioResponseDto,
  SubmitOtpRequestDto,
} from '@/api/types/mf-portfolio';
import {
  MF_PORTFOLIO_API_BASE,
  mfPortfolioGet,
  mfPortfolioPost,
} from './mf-portfolio-http';

export function initFetchApi(): Promise<FetchStepResponseDto> {
  return mfPortfolioPost<FetchStepResponseDto, Record<string, never>>(
    `${MF_PORTFOLIO_API_BASE}/fetch`,
    {},
  );
}

export function submitFetchOtpApi(
  body: SubmitOtpRequestDto,
): Promise<FetchStepResponseDto> {
  return mfPortfolioPost<FetchStepResponseDto, SubmitOtpRequestDto>(
    `${MF_PORTFOLIO_API_BASE}/fetch/otp`,
    body,
  );
}

export function getHoldingsApi(
  config?: CustomAxiosRequestConfig,
): Promise<GetPortfolioResponseDto> {
  return mfPortfolioGet<GetPortfolioResponseDto>(MF_PORTFOLIO_API_BASE, config);
}
