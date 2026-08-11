import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type { OffersResponseDto } from '@/api/types/lamf/offer.types';

const OFFER_BASE = '/api/lamf/offer';

export function getOffersApi(
  config?: CustomAxiosRequestConfig,
): Promise<OffersResponseDto> {
  return apiRequest<OffersResponseDto>(OFFER_BASE, 'GET', undefined, config);
}
