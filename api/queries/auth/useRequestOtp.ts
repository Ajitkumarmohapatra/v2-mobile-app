import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { ANALYTICS_EVENT_NAMES } from '@/analytics/events';
import { requestOtpApi, resolveOtpRequestId } from '@/api/services/auth';
import type { OnboardingOwnerGuard } from '@/lib/signup/onboarding-bootstrap';
import { useAuthStore } from '@/store/auth';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useMutation } from '@tanstack/react-query';
import type { OtpRequestPayload } from '../../types/auth.types';

interface RequestOtpMutationVariables extends OtpRequestPayload {
  ownerGuard?: OnboardingOwnerGuard;
  ownerUserId?: string;
}

const isCurrentOwner = (
  guard: OnboardingOwnerGuard | undefined,
  userId: string | undefined,
): guard is OnboardingOwnerGuard => {
  const current = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  return Boolean(
    guard &&
    userId &&
    guard.ownerUserId === userId &&
    current?.ownerUserId === guard.ownerUserId &&
    current.ownerGeneration === guard.ownerGeneration &&
    useUserStore.getState().user?.id === userId,
  );
};

export const useRequestOtp = () => {
  const setOtpRequest = useAuthStore((state) => state.setOtpRequest);

  return useMutation({
    mutationFn: (variables: RequestOtpMutationVariables) =>
      requestOtpApi({
        channel: variables.channel,
        identifier: variables.identifier,
        referralCode: variables.referralCode,
        ...(variables.appHash ? { appHash: variables.appHash } : {}),
      }),
    onMutate: (variables) => {
      if (
        variables.channel === 'email' &&
        !isCurrentOwner(variables.ownerGuard, variables.ownerUserId)
      ) {
        throw new Error('Onboarding owner was superseded');
      }
      return { ownerGuard: variables.ownerGuard };
    },
    onSuccess: (data, variables, context) => {
      if (
        variables.channel === 'email' &&
        !isCurrentOwner(context?.ownerGuard, variables.ownerUserId)
      ) {
        throw new Error('Onboarding owner was superseded');
      }
      const requestId = resolveOtpRequestId(data.requestId);
      if (data.success && requestId) {
        const params = {
          is_email: variables.channel === 'email',
          has_referral: Boolean(variables.referralCode),
        };
        // `OTP_REQUESTED` deleted — the SIP-consent flow used the same bare
        // name, making the combined count meaningless for either funnel.
        logAnalyticsEvent(ANALYTICS_EVENT_NAMES.AUTH_OTP_REQUESTED, params);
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
