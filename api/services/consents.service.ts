import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  BulkUpdateConsentDto,
  Consent,
  ConsentHistoryEntry,
  ConsentHistoryResponse,
  ConsentMutationMessageResponse,
  ConsentsListResponse,
  RevokeConsentBody,
} from '@/api/types/consents.types';
import { ConsentType } from '@/api/types/consents.types';

const CONSENTS_BASE = '/api/consents';
const CONSENTS_BY_USER_ROUTE = 'GET /api/consents/:id';
const CONSENT_HISTORY_ROUTE = 'GET /api/consents/:id/:type/history';

function unwrapList(res: ConsentsListResponse): Consent[] {
  return res.data;
}

function unwrapHistory(res: ConsentHistoryResponse): ConsentHistoryEntry[] {
  return res.data;
}

/** GET /consents/:userId */
export function getUserConsentsApi(
  userId: string,
  config?: CustomAxiosRequestConfig,
): Promise<Consent[]> {
  return apiRequest<ConsentsListResponse>(
    `${CONSENTS_BASE}/${encodeURIComponent(userId)}`,
    'GET',
    undefined,
    { ...config, schedulerRouteKey: CONSENTS_BY_USER_ROUTE },
  ).then(unwrapList);
}

/** POST /consents/revoke */
export function revokeConsentApi(
  body: RevokeConsentBody,
): Promise<ConsentMutationMessageResponse> {
  return apiRequest<ConsentMutationMessageResponse, RevokeConsentBody>(
    `${CONSENTS_BASE}/revoke`,
    'POST',
    body,
  );
}

/** GET /consents/:userId/:type/history */
export function getConsentHistoryApi(
  userId: string,
  type: ConsentType,
  config?: CustomAxiosRequestConfig,
): Promise<ConsentHistoryEntry[]> {
  return apiRequest<ConsentHistoryResponse>(
    `${CONSENTS_BASE}/${encodeURIComponent(userId)}/${encodeURIComponent(type)}/history`,
    'GET',
    undefined,
    { ...config, schedulerRouteKey: CONSENT_HISTORY_ROUTE },
  ).then(unwrapHistory);
}

/** POST /consents — bulk update (non-mandatory only) */
export function bulkUpdateConsentsApi(
  body: BulkUpdateConsentDto,
): Promise<ConsentMutationMessageResponse> {
  return apiRequest<ConsentMutationMessageResponse, BulkUpdateConsentDto>(
    CONSENTS_BASE,
    'POST',
    body,
  );
}
