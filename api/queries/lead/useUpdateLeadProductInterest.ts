import { LEAD_QUERY_KEYS } from '@/api/queries/lead/useGetLead';
import { createLeadApi } from '@/api/services/lead';
import type { LeadResponse } from '@/api/types/lead.types';
import type { SignupProductInterest } from '@/lib/signup/intent';
import { useLeadStore } from '@/store/onboarding';
import { useMutation, useQueryClient } from '@tanstack/react-query';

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
    onSuccess: (lead) => {
      setLead(lead);
      queryClient.setQueryData<LeadResponse>(
        LEAD_QUERY_KEYS.detail(lead.id),
        lead,
      );
    },
  });
};
