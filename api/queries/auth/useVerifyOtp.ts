import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { verifyOtpApi } from '@/api/services/auth';
import { useAuthStore } from '@/store/auth';
import { useUserStore } from '@/store/user';
import { useMutation } from '@tanstack/react-query';
import type { LoginUserDto } from '../../types/auth.types';
import type { User } from '../../types/user.types';

export const useVerifyOtp = () => {
  const setSession = useAuthStore((s) => s.setSession);
  const clearOtpRequest = useAuthStore((s) => s.clearOtpRequest);
  const setUser = useUserStore((s) => s.setUser);
  const mergeUser = useUserStore((s) => s.mergeUser);

  return useMutation({
    mutationFn: verifyOtpApi,
    onSuccess: (data, variables) => {
      const otpSnapshot = useAuthStore.getState().otpRequest;
      if (variables.generateAuth && data.token && data.refreshToken) {
        setSession(data.token, data.refreshToken);
      }
      if (
        variables.generateAuth &&
        data.user &&
        typeof data.user === 'object'
      ) {
        const dto = data.user as LoginUserDto;
        // Strip masked email/mobile from the DTO; verified identifier is the source of truth.
        const {
          email: _maskedEmail,
          mobile: _maskedMobile,
          ...safeFields
        } = dto;
        const user: Partial<User> = { ...safeFields };
        if (otpSnapshot.channel === 'mobile' && otpSnapshot.identifier) {
          user.mobile = otpSnapshot.identifier.trim();
          user.isMobileVerified = true;
        }
        if (otpSnapshot.channel === 'email' && otpSnapshot.identifier) {
          user.email = otpSnapshot.identifier.trim();
          user.isEmailVerified = true;
        }
        setUser(user as User);
      } else if (variables.channel === 'email' && otpSnapshot.identifier) {
        mergeUser({
          email: otpSnapshot.identifier.trim(),
          isEmailVerified: true,
        });
      }
      const params = {
        is_email: variables.channel === 'email',
        generate_auth: variables.generateAuth,
      };
      logAnalyticsEvent('AUTH_OTP_VERIFIED', params);
      logAnalyticsEvent('OTP_VERIFIED', params);
      if (variables.generateAuth && data.token) {
        logAnalyticsEvent('AUTH_LOGIN_COMPLETED', {
          is_email: variables.channel === 'email',
        });
      }
      clearOtpRequest();
    },
    onError: (_error, variables) => {
      // Structured `api_error` logging lives in the flow hooks (useOtpVerify)
      // where screen/action context is available; keep the legacy funnel
      // events here so existing dashboards are unaffected.
      const params = {
        is_email: variables.channel === 'email',
        generate_auth: variables.generateAuth,
      };
      logAnalyticsEvent('AUTH_OTP_VERIFICATION_FAILED', params);
      logAnalyticsEvent('OTP_VERIFICATION_FAILED', params);
    },
  });
};
