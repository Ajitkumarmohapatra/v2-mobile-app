import { apiRequest } from '@/api/client';
import type { OffersResponseDto } from '@/api/types/lamf/offer.types';

const OFFER_BASE = '/api/lamf/offer';

export function getOffersApi(): Promise<OffersResponseDto> {
  return apiRequest<OffersResponseDto>(OFFER_BASE, 'GET');
}
