/**
 * The write seam for the signup lead.
 *
 * A lead is read through `lead/:id` and through `useLeadStore`, which survives
 * a cold start and is what the signup router reads before any query has run.
 * Four producers write one: create, the product-interest update, the OTP verify
 * that binds a lead to a session, and the bootstrap re-read. Each used to write
 * both copies itself.
 */
import { LEAD_QUERY_KEYS } from '@/api/queries/lead/lead-query-keys';
import type { LeadResponse } from '@/api/types/lead.types';
import { orderByTimestamp, publishRecord } from '@/lib/query';
import { useLeadStore } from '@/store/onboarding';
import type { QueryClient } from '@tanstack/react-query';

/** Ordered by the server's own stamp — never by a client-side counter. */
const leadIsFresher = orderByTimestamp<LeadResponse>((lead) => lead.updatedAt);

/**
 * Publish one lead.
 *
 * @param options.persist also write the persisted store. Default true; the
 * bootstrap's own fetch passes false because its checkpoint decides afterwards
 * whether the response is still the current owner's to keep.
 */
export function applyLead(
  queryClient: QueryClient,
  lead: LeadResponse,
  options?: { persist?: boolean },
): LeadResponse {
  const id = lead.id?.trim();
  if (!id) return lead;

  const effective = publishRecord(
    queryClient,
    LEAD_QUERY_KEYS.detail(id),
    lead,
    leadIsFresher,
  );
  if (effective !== lead) return effective;

  if (options?.persist ?? true) useLeadStore.getState().setLead(lead);
  return effective;
}
