/**
 * Cache key for `/api/v1/leads`.
 *
 * Its own module so the write seam (`lead-cache.ts`) and the read hook
 * (`useGetLead.ts`) can share it without depending on each other.
 */
export const LEAD_QUERY_KEYS = {
  detail: (leadId: string | null | undefined) => ['lead', leadId] as const,
};
