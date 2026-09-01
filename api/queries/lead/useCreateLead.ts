import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { DomainEventName } from '@/analytics/domain-events';
import { applyLead } from '@/api/queries/lead/lead-cache';
import { createLeadApi, normalizeSignupLeadMobile } from '@/api/services/lead';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LEAD_QUERY_KEYS } from './useGetLead';

export const useCreateLead = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createLeadApi,
    onSuccess: async (data, variables) => {
      const verifiedMobile = normalizeSignupLeadMobile(variables.mobile);
      if (normalizeSignupLeadMobile(data.mobile) !== verifiedMobile) {
        throw new Error('Lead response mobile did not match the request');
      }

      logAnalyticsEvent(DomainEventName.LEAD_CREATED, {
        lead_id: data.id,
        has_referral_code: Boolean(data.referralCode),
        has_utm: Boolean(data.utm && Object.keys(data.utm).length > 0),
        product_interest: data.productInterest,
      });
      await queryClient.cancelQueries({
        queryKey: LEAD_QUERY_KEYS.detail(data.id),
        exact: true,
      });
      applyLead(queryClient, data);
    },
  });
};
