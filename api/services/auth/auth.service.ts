import { apiRequest } from '@/api/client';
import type {
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
  OtpVerifyResponse,
} from '@/api/types/auth.types';

export const requestOtpApi = (payload: OtpRequestPayload) => {
  return apiRequest<OtpRequestResponse, OtpRequestPayload>(
    '/api/v1/auth/otp/request',
    'POST',
    payload,
  );
};

export const verifyOtpApi = (payload: OtpVerifyPayload) => {
  return apiRequest<OtpVerifyResponse, OtpVerifyPayload>(
    '/api/v1/auth/otp/verify',
    'POST',
    payload,
  );
};

export const logoutApi = () => {
  return apiRequest<void>('/api/v1/auth/logout', 'POST', undefined, {
    unauthorizedHandling: 'passthrough',
  });
};
