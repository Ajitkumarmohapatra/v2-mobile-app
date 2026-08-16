import { LEAD_QUERY_KEYS } from '@/api/queries/lead/useGetLead';
import { createLeadApi, normalizeSignupLeadMobile } from '@/api/services/lead';
import type { LeadResponse } from '@/api/types/lead.types';
import type { SignupProductInterest } from '@/lib/signup/intent';
import {
  commitGuardedFullLeadResponse,
  type OnboardingOwnerGuard,
} from '@/lib/signup/onboarding-bootstrap';
import { useLeadStore, useOnboardingBootstrapStore } from '@/store/onboarding';
import { useMutation, useQueryClient } from '@tanstack/react-query';

const isOwnerCurrent = (guard: OnboardingOwnerGuard): boolean => {
  const current = useOnboardingBootstrapStore.getState().captureOwnerGuard();
  return Boolean(
    current &&
    current.ownerUserId === guard.ownerUserId &&
    current.ownerGeneration === guard.ownerGeneration,
  );
};

export const useUpdateLeadProductInterest = () => {
  const queryClient = useQueryClient();
  const setLead = useLeadStore((state) => state.setLead);

  return useMutation({
    mutationFn: ({
      mobile,
      productInterest,
    }: {
      mobile: string;
      productInterest: SignupProductInterest;
    }) => createLeadApi({ mobile, productInterest }),
    onMutate: async ({ mobile }) => {
      const guard = useOnboardingBootstrapStore.getState().captureOwnerGuard();
      if (!guard) throw new Error('Onboarding owner is unavailable');
      const currentLead = useLeadStore.getState().currentLead;
      if (currentLead) {
        await queryClient.cancelQueries({
          queryKey: LEAD_QUERY_KEYS.detail(currentLead.id),
          exact: true,
        });
      }
      if (!isOwnerCurrent(guard)) {
        throw new Error('Onboarding owner was superseded');
      }
      return { guard, mobile: normalizeSignupLeadMobile(mobile) };
    },
    onSuccess: async (lead, _variables, context) => {
      if (!context?.guard || !isOwnerCurrent(context.guard)) return;
      await queryClient.cancelQueries({
        queryKey: LEAD_QUERY_KEYS.detail(lead.id),
        exact: true,
      });
      const accepted = commitGuardedFullLeadResponse(
        {
          guard: context.guard,
          expectedMobile: context.mobile,
          lead,
        },
        {
          isOwnerCurrent,
          applyCheckpoint: (guard, response) =>
            useOnboardingBootstrapStore
              .getState()
              .applyLeadMutation(guard, response),
          setExactQuery: (id, response) =>
            queryClient.setQueryData<LeadResponse>(
              LEAD_QUERY_KEYS.detail(id),
              response,
            ),
          setLead,
        },
      );
      if (!accepted) throw new Error('Lead response was superseded');
    },
  });
};
