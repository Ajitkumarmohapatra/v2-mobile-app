import { apiRequest } from '@/api/client';
import type {
  AssignLenderDto,
  AssignLenderResponse,
  LenderRedirectionUrlResponse,
  LenderServiceabilityResponse,
} from '@/api/types/lamf/lender.types';
import { LenderEnum } from '@/api/types/lamf/lender.types';

const LENDER_BASE = '/api/v1/lender';

/** POST /lender/users/:userId/assign */
export function assignLenderToUserApi(
  userId: string,
  body: AssignLenderDto,
): Promise<AssignLenderResponse> {
  return apiRequest<AssignLenderResponse, AssignLenderDto>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/assign`,
    'POST',
    body,
  );
}

/** GET /lender/users/:userId/redirection-url/:lender */
export function getLenderRedirectionUrlApi(
  userId: string,
  lender: LenderEnum,
): Promise<LenderRedirectionUrlResponse> {
  return apiRequest<LenderRedirectionUrlResponse>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/redirection-url/${encodeURIComponent(lender)}`,
    'GET',
    undefined,
  );
}

/** GET /lender/users/:userId/serviceability */
export function getLenderServiceabilityApi(
  userId: string,
): Promise<LenderServiceabilityResponse> {
  return apiRequest<LenderServiceabilityResponse>(
    `${LENDER_BASE}/users/${encodeURIComponent(userId)}/serviceability`,
    'GET',
    undefined,
  );
}
