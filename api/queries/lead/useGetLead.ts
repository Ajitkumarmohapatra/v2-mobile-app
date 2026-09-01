import { logAnalyticsEventOnce } from '@/analytics/once';
import { applyLead } from '@/api/queries/lead/lead-cache';
import { LEAD_QUERY_KEYS } from '@/api/queries/lead/lead-query-keys';
import { getLeadApi } from '@/api/services/lead';
import { useUserStore } from '@/store/user';
import { useQuery, useQueryClient } from '@tanstack/react-query';

export { applyLead } from '@/api/queries/lead/lead-cache';
export { LEAD_QUERY_KEYS } from '@/api/queries/lead/lead-query-keys';

function logLeadStatus(leadId: string, status?: string | null): void {
  const normalized = status?.trim().toUpperCase();
  if (!normalized) return;
  const event =
    normalized === 'VERIFIED'
      ? 'LEAD_VERIFIED'
      : normalized === 'APPROVED'
        ? 'LEAD_APPROVED'
        : normalized === 'REJECTED'
          ? 'LEAD_REJECTED'
          : null;

  if (!event) return;
  logAnalyticsEventOnce(event, `lead:${leadId}`, normalized, {
    status: normalized.toLowerCase(),
  });
}

export const useGetLead = (leadId: string | null | undefined) => {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: LEAD_QUERY_KEYS.detail(leadId),
    queryFn: async ({ signal }) => {
      const expectedMobile = useUserStore.getState().user?.mobile;
      const data = await getLeadApi(leadId!, { signal });
      const mobileMatches = Boolean(
        expectedMobile &&
        expectedMobile.replace(/\D/g, '') === data.mobile.replace(/\D/g, ''),
      );
      if (expectedMobile && !mobileMatches) {
        const error = new Error('Onboarding lead response was superseded');
        error.name = 'OnboardingResponseSupersededError';
        throw error;
      }
      logLeadStatus(data.id, data.status);
      return applyLead(queryClient, data, { persist: mobileMatches });
    },
    enabled: Boolean(leadId),
    retry: false,
  });
};
