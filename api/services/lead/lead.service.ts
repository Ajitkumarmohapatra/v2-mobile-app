import { apiRequest } from '@/api/client';
import type {
  CreateLeadApiRequest,
  LeadResponse,
} from '@/api/types/lead.types';
import { normalizeSignupLeadMobile } from './signup-lead-payload';

const LEADS_BASE = '/api/v1/leads';

export const createLeadApi = (payload: CreateLeadApiRequest) => {
  const safePayload = {
    ...payload,
    mobile: normalizeSignupLeadMobile(payload.mobile),
  };

  return apiRequest<LeadResponse, CreateLeadApiRequest>(
    LEADS_BASE,
    'POST',
    safePayload,
  );
};

export const getLeadApi = (id: string) => {
  return apiRequest<LeadResponse>(`${LEADS_BASE}/${id}`, 'GET');
};
