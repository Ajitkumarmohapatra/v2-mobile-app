import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import { LoanEntity } from '@/api/types/lamf/loan-creation.types';
import type { PostLoanReportResponseDto } from '@/api/types/lamf/post-loan.types';

// Matches @Controller({ path: 'lamf/post-loan', version: '1' })
const POST_LOAN_BASE = '/api/v1/lamf/post-loan';

export function getPostLoanDetailsApi(
  config?: CustomAxiosRequestConfig,
): Promise<LoanEntity> {
  return apiRequest<LoanEntity>(
    `${POST_LOAN_BASE}/details`,
    'GET',
    undefined,
    config,
  );
}

export function getSoaReportApi(): Promise<PostLoanReportResponseDto> {
  return apiRequest<PostLoanReportResponseDto>(`${POST_LOAN_BASE}/soa`, 'GET');
}

export function getHoldingStatementApi(): Promise<PostLoanReportResponseDto> {
  return apiRequest<PostLoanReportResponseDto>(
    `${POST_LOAN_BASE}/holding-statement`,
    'GET',
  );
}
