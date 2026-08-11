import { logAnalyticsEventOnce } from '@/analytics/once';
import { getLeadApi } from '@/api/services/lead';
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
      const data = await getLeadApi(leadId!, { signal });
      logLeadStatus(data.id, data.status);
      return data;
    },
    enabled: Boolean(leadId),
  });
};
