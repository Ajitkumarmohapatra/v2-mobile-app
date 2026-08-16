import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { createLeadApi, normalizeSignupLeadMobile } from '@/api/services/lead';
import {
  commitGuardedFullLeadResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { useLeadStore, useOnboardingBootstrapStore } from '@/store/onboarding';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LEAD_QUERY_KEYS } from './useGetLead';

export const useCreateLead = () => {
  const setLead = useLeadStore((state) => state.setLead);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createLeadApi,
    onMutate: () => ({
      ownerGuard: useOnboardingBootstrapStore.getState().captureOwnerGuard(),
    }),
    onSuccess: async (data, variables, context) => {
      const verifiedMobile = normalizeSignupLeadMobile(variables.mobile);
      if (normalizeSignupLeadMobile(data.mobile) !== verifiedMobile) {
        throw new Error('Lead response mobile did not match the request');
      }

      logAnalyticsEvent('LEAD_CREATED', {
        has_referral: Boolean(data.referralCode),
        has_utm: Boolean(data.utm && Object.keys(data.utm).length > 0),
        utm_medium: data.utm?.utmMedium,
        utm_id: data.utm?.utmId,
        utm_content: data.utm?.utmContent,
        utm_source: data.utm?.gclid ? 'google ads' : data.utm?.utmSource,
        utm_campaign: data.utm?.gclid ?? data.utm?.utmCampaign,
        source: data.utm?.gclid ? 'google ads' : data.source,
        product_interest: data.productInterest,
      });
      const guard = context?.ownerGuard;
      await queryClient.cancelQueries({
        queryKey: LEAD_QUERY_KEYS.detail(data.id),
        exact: true,
      });
      if (!guard) {
        setLead(data);
        queryClient.setQueryData(LEAD_QUERY_KEYS.detail(data.id), data);
        return;
      }
      const isOwnerCurrent = (expected: OnboardingOwnerGuard) => {
        const current = useOnboardingBootstrapStore
          .getState()
          .captureOwnerGuard();
        return Boolean(
          current &&
          current.ownerUserId === expected.ownerUserId &&
          current.ownerGeneration === expected.ownerGeneration,
        );
      };
      const accepted = commitGuardedFullLeadResponse(
        { guard, expectedMobile: verifiedMobile, lead: data },
        {
          isOwnerCurrent,
          applyCheckpoint: (owner, response) =>
            useOnboardingBootstrapStore
              .getState()
              .applyLeadMutation(owner, response),
          setExactQuery: (id, response) =>
            queryClient.setQueryData(LEAD_QUERY_KEYS.detail(id), response),
          setLead,
        },
      );
      if (!accepted) throw new Error('Lead response was superseded');
    },
  });
};
