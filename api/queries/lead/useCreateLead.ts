import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { DomainEventName } from '@/analytics/domain-events';
import { applyLead } from '@/api/queries/lead/lead-cache';
import { createLeadApi, normalizeSignupLeadMobile } from '@/api/services/lead';
import {
  commitGuardedFullLeadResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LEAD_QUERY_KEYS } from './useGetLead';

export const useCreateLead = () => {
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

      // Presence flags only. This is a Google Ads conversion event, and the
      // campaign detail it would otherwise carry — a click id, a Meta
      // ciphertext — belongs in the attribution call, not in an ad platform's
      // event parameters.
      logAnalyticsEvent(DomainEventName.LEAD_CREATED, {
        lead_id: data.id,
        has_referral_code: Boolean(data.referralCode),
        has_utm: Boolean(data.utm && Object.keys(data.utm).length > 0),
        product_interest: data.productInterest,
      });
      const guard = context?.ownerGuard;
      await queryClient.cancelQueries({
        queryKey: LEAD_QUERY_KEYS.detail(data.id),
        exact: true,
      });
      if (!guard) {
        applyLead(queryClient, data);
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
          // Both copies, one writer, ordered by the server's `updatedAt`.
          // `setExactQuery` and `setLead` are the checkpoint's two hooks for
          // the two copies; the seam writes them together.
          setExactQuery: () => {},
          setLead: (response) => {
            applyLead(queryClient, response);
          },
        },
      );
      if (!accepted) throw new Error('Lead response was superseded');
    },
  });
};
