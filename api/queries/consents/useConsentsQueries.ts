import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import {
  bulkUpdateConsentsApi,
  getConsentHistoryApi,
  getUserConsentsApi,
  revokeConsentApi,
} from '@/api/services/consents.service';
import type {
  BulkUpdateConsentDto,
  Consent,
  RevokeConsentBody,
} from '@/api/types/consents.types';
import { ConsentType } from '@/api/types/consents.types';
import { markStaleThenRecoverActive } from '@/lib/query';
import { useConsentsStore } from '@/store/onboarding';
import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';

export const CONSENTS_QUERY_KEYS = {
  all: ['consents'] as const,
  user: (userId: string) => [...CONSENTS_QUERY_KEYS.all, userId] as const,
  history: (userId: string, type: ConsentType) =>
    [...CONSENTS_QUERY_KEYS.user(userId), 'history', type] as const,
};

/**
 * The write seam for a user's consent rows.
 *
 * Consents are read through the query key and through `useConsentsStore`, which
 * is persisted. The store used to be filled by a `useEffect` in a hook that had
 * to be mounted somewhere — so whether the two copies agreed depended on which
 * screen was on screen. The read itself writes both now.
 */
export function applyConsents(
  queryClient: QueryClient,
  userId: string,
  consents: Consent[],
): Consent[] {
  const id = userId?.trim();
  if (!id) return consents;
  queryClient.setQueryData<Consent[]>(CONSENTS_QUERY_KEYS.user(id), consents);
  useConsentsStore.getState().setConsents(id, consents);
  return consents;
}

export function useUserConsentsQuery(userId: string | undefined) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: userId
      ? CONSENTS_QUERY_KEYS.user(userId)
      : (['consents', 'none'] as const),
    queryFn: async ({ signal }) =>
      applyConsents(
        queryClient,
        userId!,
        await getUserConsentsApi(userId!, { signal }),
      ),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });
}

export function useConsentHistoryQuery(
  userId: string | undefined,
  type: ConsentType | undefined,
) {
  return useQuery({
    queryKey:
      userId && type
        ? CONSENTS_QUERY_KEYS.history(userId, type)
        : (['consents', 'history', 'none'] as const),
    queryFn: ({ signal }) => getConsentHistoryApi(userId!, type!, { signal }),
    enabled: !!userId && !!type,
    staleTime: 1000 * 60 * 2,
  });
}

export function useRevokeConsentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: RevokeConsentBody) => revokeConsentApi(body),
    onSuccess: (_data, { userId, type }) => {
      logAnalyticsEvent('CONSENT_REVOKED', {
        consent_type: type,
      });
      // The response is a receipt, not the new rows — only a reason to re-read.
      markStaleThenRecoverActive(
        queryClient,
        [CONSENTS_QUERY_KEYS.user(userId)],
        {
          context: {
            api: 'consents/revoke',
            flow: 'consents',
            action: 'refresh_consents',
          },
        },
      );
    },
  });
}

export function useBulkUpdateConsentsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: BulkUpdateConsentDto) => bulkUpdateConsentsApi(body),
    onSuccess: (_data, { userId, consents }) => {
      logConsentEvents(consents);
      markStaleThenRecoverActive(
        queryClient,
        [CONSENTS_QUERY_KEYS.user(userId)],
        {
          context: {
            api: 'consents/bulk',
            flow: 'consents',
            action: 'refresh_consents',
          },
        },
      );
    },
  });
}

export function logConsentEvents(
  consents: Partial<Record<ConsentType, boolean>>,
): void {
  for (const [type, granted] of Object.entries(consents) as [
    ConsentType,
    boolean | undefined,
  ][]) {
    if (!granted) continue;
    logAnalyticsEvent('CONSENT_GRANTED', { consent_type: type });
    const specific = CONSENT_ANALYTICS_EVENTS[type];
    if (specific) {
      logAnalyticsEvent(specific, { consent_type: type });
    }
  }
}

const CONSENT_ANALYTICS_EVENTS: Partial<
  Record<ConsentType, Parameters<typeof logAnalyticsEvent>[0]>
> = {
  [ConsentType.CREDIT_BUREAU]: 'CONSENT_CREDIT_BUREAU_GRANTED',
  [ConsentType.TERMS_AND_CONDITIONS]: 'CONSENT_TERMS_AND_CONDITIONS_ACCEPTED',
  [ConsentType.PRIVACY_POLICY]: 'CONSENT_PRIVACY_POLICY_ACCEPTED',
  [ConsentType.MUTUAL_FUND_PORTFOLIO]: 'CONSENT_PORTFOLIO_ACCESS_GRANTED',
  [ConsentType.DATA_SHARING_WITH_LENDING_PARTNERS]:
    'CONSENT_DATA_SHARING_GRANTED',
  [ConsentType.PARTNER_DATA_SHARING]: 'CONSENT_DATA_SHARING_GRANTED',
  [ConsentType.EMAIL_MARKETING]: 'CONSENT_MARKETING_EMAIL_GRANTED',
  [ConsentType.SMS_MARKETING]: 'CONSENT_MARKETING_SMS_GRANTED',
  [ConsentType.WHATSAPP_MARKETING]: 'CONSENT_MARKETING_WHATSAPP_GRANTED',
};
