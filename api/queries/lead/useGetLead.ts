import { logAnalyticsEventOnce } from '@/analytics/once';
import { applyLead } from '@/api/queries/lead/lead-cache';
import { LEAD_QUERY_KEYS } from '@/api/queries/lead/lead-query-keys';
import { getLeadApi } from '@/api/services/lead';
import { useOnboardingBootstrapStore } from '@/store/onboarding';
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
      const checkpoint = useOnboardingBootstrapStore.getState();
      const ownerGuard = checkpoint.captureOwnerGuard();
      const fetchGuard = checkpoint.captureFetchGuard('lead');
      const expectedMobile = useUserStore.getState().user?.mobile;
      const data = await getLeadApi(leadId!, { signal });
      const currentGuard = useOnboardingBootstrapStore
        .getState()
        .captureOwnerGuard();
      const ownerCurrent = Boolean(
        ownerGuard &&
        currentGuard &&
        currentGuard.ownerUserId === ownerGuard.ownerUserId &&
        currentGuard.ownerGeneration === ownerGuard.ownerGeneration,
      );
      const mobileMatches =
        expectedMobile?.replace(/\D/g, '') === data.mobile.replace(/\D/g, '');
      if (
        ownerGuard &&
        (!ownerCurrent ||
          !mobileMatches ||
          !useOnboardingBootstrapStore
            .getState()
            .applyLeadFetch(fetchGuard, data))
      ) {
        const error = new Error('Onboarding lead response was superseded');
        error.name = 'OnboardingResponseSupersededError';
        throw error;
      }
      logLeadStatus(data.id, data.status);
      // One writer for the lead. The guard above decides whether this response
      // is still the current owner's; the seam decides where it lands.
      return applyLead(queryClient, data, { persist: Boolean(ownerGuard) });
    },
    enabled: Boolean(leadId),
    retry: false,
  });
};
