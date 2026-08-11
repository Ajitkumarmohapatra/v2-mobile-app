import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import { createLeadApi, normalizeSignupLeadMobile } from '@/api/services/lead';
import { useLeadStore } from '@/store/onboarding';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { LEAD_QUERY_KEYS } from './useGetLead';

export const useCreateLead = () => {
  const setLead = useLeadStore((state) => state.setLead);
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createLeadApi,
    onSuccess: (data, variables) => {
      const verifiedMobile = normalizeSignupLeadMobile(variables.mobile);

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
      const lead = { ...data, mobile: verifiedMobile };
      setLead(lead);
      // Creation is the only write owner. Seed the detail read it enables so
      // onboarding never immediately asks the server for the lead it received.
      queryClient.setQueryData(LEAD_QUERY_KEYS.detail(data.id), lead);
    },
  });
};
