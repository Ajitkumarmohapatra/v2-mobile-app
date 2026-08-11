import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  AssignLenderDto,
  AssignLenderResponse,
  LenderRedirectionUrlResponse,
  LenderServiceabilityResponse,
} from '@/api/types/lamf/lender.types';
import { LenderEnum } from '@/api/types/lamf/lender.types';

const LENDER_BASE = '/api/v1/lender';
const ASSIGN_LENDER_ROUTE = 'POST /api/v1/lender/users/:id/assign';
const LENDER_REDIRECTION_ROUTE =
  'GET /api/v1/lender/users/:id/redirection-url/:lender';
const LENDER_SERVICEABILITY_ROUTE =
  'GET /api/v1/lender/users/:id/serviceability';

/** POST /lender/users/:userId/assign */
export function assignLenderToUserApi(
  userId: string,
  body: AssignLenderDto,
): Promise<AssignLenderResponse> {
  return apiRequest<AssignLenderResponse, AssignLenderDto>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/assign`,
    'POST',
    body,
    { schedulerRouteKey: ASSIGN_LENDER_ROUTE },
  );
}

/** GET /lender/users/:userId/redirection-url/:lender */
export function getLenderRedirectionUrlApi(
  userId: string,
  lender: LenderEnum,
  config?: CustomAxiosRequestConfig,
): Promise<LenderRedirectionUrlResponse> {
  return apiRequest<LenderRedirectionUrlResponse>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/redirection-url/${encodeURIComponent(lender)}`,
    'GET',
    undefined,
    {
      ...config,
      schedulerRouteKey: LENDER_REDIRECTION_ROUTE,
      rateLimitReplay: 'never',
    },
  );
}

/** GET /lender/users/:userId/serviceability */
export function getLenderServiceabilityApi(
  userId: string,
  config?: CustomAxiosRequestConfig,
): Promise<LenderServiceabilityResponse> {
  return apiRequest<LenderServiceabilityResponse>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/serviceability`,
    'GET',
    undefined,
    { ...config, schedulerRouteKey: LENDER_SERVICEABILITY_ROUTE },
  );
}
