import { logAnalyticsEventOnce } from '@/analytics/once';
import { getLeadApi } from '@/api/services/lead';
import { useLeadStore, useOnboardingBootstrapStore } from '@/store/onboarding';
import { useUserStore } from '@/store/user';
import { useQuery } from '@tanstack/react-query';

export const LEAD_QUERY_KEYS = {
  detail: (leadId: string | null | undefined) => ['lead', leadId] as const,
};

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
      if (ownerGuard) useLeadStore.getState().setLead(data);
      logLeadStatus(data.id, data.status);
      return data;
    },
    enabled: Boolean(leadId),
    retry: false,
  });
};
