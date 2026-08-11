import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  InitResponseKycDto,
  KycStatusResponseDto,
  KycTypeEnum,
  PhotoVerificationDto,
  PhotoVerificationResponseDto,
} from '@/api/types/lamf/kyc.types';

// Matches the @Controller({ path: 'lamf/kyc', version: '1' }) decorator
const KYC_BASE = '/api/v1/lamf/kyc';

export function getKycStatusApi(
  config?: CustomAxiosRequestConfig,
): Promise<KycStatusResponseDto> {
  return apiRequest<KycStatusResponseDto>(
    `${KYC_BASE}/status`,
    'GET',
    undefined,
    config,
  );
}

export function initKycApi(type?: KycTypeEnum): Promise<InitResponseKycDto> {
  // Append the optional type enum as a query parameter if provided
  const url = type ? `${KYC_BASE}/init?type=${type}` : `${KYC_BASE}/init`;
  return apiRequest<InitResponseKycDto>(url, 'POST');
}

export function initPhotoVerificationApi(
  body: PhotoVerificationDto,
): Promise<PhotoVerificationResponseDto> {
  return apiRequest<PhotoVerificationResponseDto, PhotoVerificationDto>(
    `${KYC_BASE}/photo-verification`,
    'POST',
    body,
  );
}
