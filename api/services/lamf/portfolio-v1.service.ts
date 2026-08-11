import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  FetchStepResponseDto,
  GetPortfolioV1ResponseDto,
  SubmitOtpV1RequestDto,
} from '@/api/types/lamf/portfolio-v1.types';

const PORTFOLIO_V1_BASE = '/api/v1/portfolio';

export function startPortfolioFetchV1Api(): Promise<FetchStepResponseDto> {
  return apiRequest<FetchStepResponseDto>(`${PORTFOLIO_V1_BASE}/fetch`, 'POST');
}

export function submitPortfolioOtpV1Api(
  body: SubmitOtpV1RequestDto,
): Promise<FetchStepResponseDto> {
  return apiRequest<FetchStepResponseDto, SubmitOtpV1RequestDto>(
    `${PORTFOLIO_V1_BASE}/fetch/otp`,
    'POST',
    body,
  );
}

/** GET /api/v1/portfolio — returns stored holdings after a successful fetch attempt. */
export function getPortfolioV1Api(
  config?: CustomAxiosRequestConfig,
): Promise<GetPortfolioV1ResponseDto> {
  return apiRequest<GetPortfolioV1ResponseDto>(
    PORTFOLIO_V1_BASE,
    'GET',
    undefined,
    config,
  );
}
