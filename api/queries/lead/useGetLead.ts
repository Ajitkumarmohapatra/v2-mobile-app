import { logAnalyticsEventOnce } from '@/analytics/once';
import { getLeadApi } from '@/api/services/lead';
import { useQuery } from '@tanstack/react-query';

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
    queryKey: ['lead', leadId],
    queryFn: async () => {
      const data = await getLeadApi(leadId as string);
      logLeadStatus(data.id, data.status);
      return data;
    },
    enabled: !!leadId,
  });
};
