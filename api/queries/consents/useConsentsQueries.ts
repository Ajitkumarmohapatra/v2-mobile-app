import { logEvent as logAnalyticsEvent } from '@/analytics/analytics';
import {
  bulkUpdateConsentsApi,
  getConsentHistoryApi,
  getUserConsentsApi,
  revokeConsentApi,
} from '@/api/services/consents.service';
import type {
  BulkUpdateConsentDto,
  RevokeConsentBody,
} from '@/api/types/consents.types';
import { ConsentType } from '@/api/types/consents.types';
import { useConsentsStore } from '@/store/onboarding';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

export const CONSENTS_QUERY_KEYS = {
  all: ['consents'] as const,
  user: (userId: string) => [...CONSENTS_QUERY_KEYS.all, userId] as const,
  history: (userId: string, type: ConsentType) =>
    [...CONSENTS_QUERY_KEYS.user(userId), 'history', type] as const,
};

export function useUserConsentsQuery(userId: string | undefined) {
  return useQuery({
    queryKey: userId
      ? CONSENTS_QUERY_KEYS.user(userId)
      : (['consents', 'none'] as const),
    queryFn: ({ signal }) => getUserConsentsApi(userId!, { signal }),
    enabled: !!userId,
    staleTime: 1000 * 60 * 2,
  });
}

/**
 * Keeps `useConsentsStore` in sync with the latest GET /consents/:userId result.
 */
export function useSyncConsentsToStore(userId: string | undefined) {
  const query = useUserConsentsQuery(userId);
  const setConsents = useConsentsStore((s) => s.setConsents);

  useEffect(() => {
    if (userId && query.data) {
      setConsents(userId, query.data);
    }
  }, [userId, query.data, setConsents]);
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
      queryClient.invalidateQueries({
        queryKey: CONSENTS_QUERY_KEYS.user(userId),
      });
    },
  });
}

export function useBulkUpdateConsentsMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (body: BulkUpdateConsentDto) => bulkUpdateConsentsApi(body),
    onSuccess: (_data, { userId, consents }) => {
      logConsentEvents(consents);
      queryClient.invalidateQueries({
        queryKey: CONSENTS_QUERY_KEYS.user(userId),
      });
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
