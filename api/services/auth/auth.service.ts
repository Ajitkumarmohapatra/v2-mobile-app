import { apiRequest } from '@/api/client';
import type {
  OtpRequestPayload,
  OtpRequestResponse,
  OtpVerifyPayload,
  OtpVerifyResponse,
  VerifyEmailWithGooglePayload,
  VerifyEmailWithGoogleResponse,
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
    // 400 = INVALID_OTP / OTP_EXPIRED / OTP_ALREADY_USED / max attempts.
    { unreportedStatuses: [400] },
  );
};

/** Google-based email verification. Requires the existing BlinkMoney JWT. */
export const verifyEmailWithGoogleApi = (
  payload: VerifyEmailWithGooglePayload,
) => {
  return apiRequest<
    VerifyEmailWithGoogleResponse,
    VerifyEmailWithGooglePayload
  >('/api/v1/auth/email/google/verify', 'POST', payload);
};

export const logoutApi = () => {
  return apiRequest<void>('/api/v1/auth/logout', 'POST', undefined, {
    unauthorizedHandling: 'passthrough',
  });
};
