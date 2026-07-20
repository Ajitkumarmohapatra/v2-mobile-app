import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { requestOtpApi, resolveOtpRequestId } from '@/api/services/auth';
import { useAuthStore } from '@/store/auth';
import { useMutation } from '@tanstack/react-query';
import type { OtpRequestPayload } from '../../types/auth.types';

export const useRequestOtp = () => {
  const setOtpRequest = useAuthStore((state) => state.setOtpRequest);

  return useMutation({
    mutationFn: requestOtpApi,
    onSuccess: (data, variables: OtpRequestPayload) => {
      const requestId = resolveOtpRequestId(data.requestId);
      if (data.success && requestId) {
        const params = {
          is_email: variables.channel === 'email',
          has_referral: Boolean(variables.referralCode),
        };
        logAnalyticsEvent('AUTH_OTP_REQUESTED', params);
        logAnalyticsEvent('OTP_REQUESTED', params);
        setOtpRequest({
          requestId,
          identifier: variables.identifier,
          channel: variables.channel,
          referralCode: variables.referralCode ?? null,
        });
      }
    },
  });
};
