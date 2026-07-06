import { apiRequest } from '@/api/client';
import type { ServiceabilityResponseDto } from '@/api/types/lamf/serviceability.types';

const SERVICEABILITY_BASE = '/api/v1/lamf/serviceability';

export function getServiceabilityApi(): Promise<ServiceabilityResponseDto> {
  return apiRequest<ServiceabilityResponseDto>(
    `${SERVICEABILITY_BASE}/`,
    'GET',
  );
}
