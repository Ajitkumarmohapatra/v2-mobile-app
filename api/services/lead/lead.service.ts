import { apiRequest } from '@/api/client';
import type {
  CreateLeadApiRequest,
  LeadResponse,
} from '@/api/types/lead.types';
import { normalizeSignupLeadMobile } from './signup-lead-payload';

export const createLeadApi = (payload: CreateLeadApiRequest) => {
  const safePayload = {
    ...payload,
    mobile: normalizeSignupLeadMobile(payload.mobile),
  };

  return apiRequest<LeadResponse, CreateLeadApiRequest>(
    '/api/v1/leads',
    'POST',
    safePayload,
  );
};

export const getLeadApi = (id: string) => {
  return apiRequest<LeadResponse>(`/api/v1/leads/${id}`, 'GET');
};
