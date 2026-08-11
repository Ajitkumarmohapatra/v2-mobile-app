import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  IfscLookupResponseDto,
  PanFromMobileLookupResponseDto,
  PincodeLookupResponseDto,
} from '@/api/types/lookup.types';

const LOOKUP_BASE = '/api/v1/lookup';

export function lookupIfscApi(
  ifsc: string,
  config?: CustomAxiosRequestConfig,
): Promise<IfscLookupResponseDto> {
  return apiRequest<IfscLookupResponseDto>(
    `${LOOKUP_BASE}/ifsc?ifsc=${encodeURIComponent(ifsc)}`,
    'GET',
    undefined,
    config,
  );
}

export function lookupPincodeApi(
  pincode: string,
  config?: CustomAxiosRequestConfig,
): Promise<PincodeLookupResponseDto> {
  return apiRequest<PincodeLookupResponseDto>(
    `${LOOKUP_BASE}/pincode?pincode=${encodeURIComponent(pincode)}`,
    'GET',
    undefined,
    config,
  );
}

export function lookupPanFromMobileApi(
  mobile: string,
): Promise<PanFromMobileLookupResponseDto> {
  return apiRequest<PanFromMobileLookupResponseDto>(
    `${LOOKUP_BASE}/pan-from-mobile?mobile=${encodeURIComponent(mobile)}`,
    'GET',
  );
}
