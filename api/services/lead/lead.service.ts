import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  CaptureInstallReferrerRequest,
  CaptureInstallReferrerResponse,
  CreateLeadApiRequest,
  LeadResponse,
} from '@/api/types/lead.types';
import { Platform } from 'react-native';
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

/**
 * Hand the backend everything the install carried, keyed to the mobile the
 * lead was just created against.
 *
 * Separate from `createLeadApi` on purpose: this is the raw, unparsed payload
 * the attribution classifier needs, and it is fire-and-forget — attribution
 * must never be able to fail a signup.
 */
export const captureInstallReferrerApi = (
  payload: CaptureInstallReferrerRequest,
) => {
  const safePayload: CaptureInstallReferrerRequest = {
    ...payload,
    mobile: normalizeSignupLeadMobile(payload.mobile),
    platform:
      Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web',
  };

  return apiRequest<
    CaptureInstallReferrerResponse,
    CaptureInstallReferrerRequest
  >(`${LEADS_BASE}/install-referrer`, 'POST', safePayload, {
    unauthorizedHandling: 'passthrough',
  });
};

export const getLeadApi = (id: string, config?: CustomAxiosRequestConfig) => {
  return apiRequest<LeadResponse>(
    `${LEADS_BASE}/${id}`,
    'GET',
    undefined,
    config,
  );
};
