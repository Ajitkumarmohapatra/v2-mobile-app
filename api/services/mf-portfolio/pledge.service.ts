import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  InitPledgeResponseDto,
  ListPledgesResponseDto,
  PledgeStatusResponseDto,
  SelectPledgesRequestDto,
  VerifyPledgeOtpRequestDto,
  VerifyPledgeResponseDto,
} from '@/api/types/mf-portfolio';
import {
  MF_PORTFOLIO_PLEDGE_BASE,
  mfPortfolioGet,
  mfPortfolioPost,
} from './mf-portfolio-http';

export function selectPledgesApi(
  body: SelectPledgesRequestDto,
): Promise<ListPledgesResponseDto> {
  return mfPortfolioPost<ListPledgesResponseDto, SelectPledgesRequestDto>(
    `${MF_PORTFOLIO_PLEDGE_BASE}/select`,
    body,
  );
}

export function listPledgesApi(
  config?: CustomAxiosRequestConfig,
): Promise<ListPledgesResponseDto> {
  return mfPortfolioGet<ListPledgesResponseDto>(
    MF_PORTFOLIO_PLEDGE_BASE,
    config,
  );
}

export function initPledgeApi(): Promise<InitPledgeResponseDto> {
  return mfPortfolioPost<InitPledgeResponseDto, Record<string, never>>(
    `${MF_PORTFOLIO_PLEDGE_BASE}/init`,
    {},
  );
}

export function verifyPledgeOtpApi(
  body: VerifyPledgeOtpRequestDto,
): Promise<VerifyPledgeResponseDto> {
  return mfPortfolioPost<VerifyPledgeResponseDto, VerifyPledgeOtpRequestDto>(
    `${MF_PORTFOLIO_PLEDGE_BASE}/verify`,
    body,
  );
}

export function getPledgeStatusApi(
  config?: CustomAxiosRequestConfig,
): Promise<PledgeStatusResponseDto> {
  return mfPortfolioGet<PledgeStatusResponseDto>(
    `${MF_PORTFOLIO_PLEDGE_BASE}/status`,
    config,
  );
}
