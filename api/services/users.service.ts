import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  BankAccountResponseDto,
  BankFetchStatusResponseDto,
  BankVerificationStatusResponseDto,
  BasicDetailsDto,
  BasicDetailsResponseDto,
  CreateBankAccountDto,
  DeviceAttributionPayload,
  DeviceAttributionResponse,
  InitiateBankFetchResponseDto,
  SkanConversionValueResponse,
  SupportDevicePayload,
  UpdateBankAccountDto,
  UpdateUserDto,
  User,
} from '@/api/types/user.types';

const USERS_BASE = '/api/v1/users';

/**
 * Register this device's ad identifiers against the signed-in user.
 *
 * `passthrough` on 401: this is a fire-and-forget reporter that runs off an
 * auth-state change, so a token that expired in the gap is its own problem to
 * drop, not a reason to push the app through the global logout path.
 */
export function registerDeviceApi(
  body: DeviceAttributionPayload,
  authToken: string,
): Promise<DeviceAttributionResponse> {
  return apiRequest<DeviceAttributionResponse, DeviceAttributionPayload>(
    `${USERS_BASE}/device`,
    'POST',
    body,
    {
      unauthorizedHandling: 'passthrough',
      expectedAuthToken: authToken,
      priority: 'background',
    },
  );
}

/**
 * Report this installation's device details for the support profile.
 * Fire-and-forget like `registerDeviceApi`: a 401 here is dropped, never a
 * reason to push the app through global logout.
 */
export function reportSupportDeviceApi(
  body: SupportDevicePayload,
  authToken: string,
): Promise<unknown> {
  return apiRequest<unknown, SupportDevicePayload>(
    `${USERS_BASE}/devices`,
    'POST',
    body,
    {
      unauthorizedHandling: 'passthrough',
      expectedAuthToken: authToken,
      priority: 'background',
    },
  );
}

export function getSkanConversionValueApi(
  measurementStartedAt: string,
): Promise<SkanConversionValueResponse> {
  const query = new URLSearchParams({ measurementStartedAt });
  return apiRequest<SkanConversionValueResponse>(
    `${USERS_BASE}/device/conversion-value?${query.toString()}`,
    'GET',
    undefined,
    { unauthorizedHandling: 'passthrough' },
  );
}

export function getUserApi(
  id: string,
  config?: CustomAxiosRequestConfig,
): Promise<User> {
  return apiRequest<User>(`${USERS_BASE}/${id}`, 'GET', undefined, config);
}

export function updateUserApi(
  id: string,
  body: UpdateUserDto,
): Promise<User | null> {
  return apiRequest<User | null, UpdateUserDto>(
    `${USERS_BASE}/${id}`,
    'POST',
    body,
  );
}

export function submitPanDetailsApi(
  id: string,
  body: Pick<
    UpdateUserDto,
    'dateOfBirth' | 'firstName' | 'middleName' | 'lastName' | 'gender'
  >,
): Promise<User | null> {
  return apiRequest<User | null, UpdateUserDto>(
    `${USERS_BASE}/${id}`,
    'POST',
    body,
  );
}

export interface PanIdentityResponse {
  fullName: string;
  dateOfBirth: string;
}

export function fetchPanDetailsApi(
  panNumber: string,
): Promise<PanIdentityResponse> {
  return apiRequest<PanIdentityResponse, { panNumber: string }>(
    `${USERS_BASE}/pan/details`,
    'POST',
    { panNumber },
    { unreportedStatuses: [400] },
  );
}

export interface SuggestedPanResponse {
  maskedPan: string | null;
}

export function fetchSuggestedPanApi(): Promise<SuggestedPanResponse> {
  return apiRequest<SuggestedPanResponse>(`${USERS_BASE}/pan/suggested`, 'GET');
}

export interface VerifyPanResponse {
  success: boolean;
  error?: string;
}

export interface VerifyPanPayload {
  panNumber?: string;
  useSuggestedPan?: boolean;
}

export function verifyPanApi(
  payload: VerifyPanPayload = {},
): Promise<VerifyPanResponse> {
  return apiRequest<VerifyPanResponse, VerifyPanPayload>(
    `${USERS_BASE}/pan/verify`,
    'POST',
    payload,
    // 400 = the backend rejected the PAN (mismatch, in use, invalid DOB).
    { unreportedStatuses: [400] },
  );
}

export interface PopulateUserDetailsResponse {
  success: boolean;
  reason?: string;
}

export function populateUserDetailsApi(): Promise<PopulateUserDetailsResponse> {
  return apiRequest<PopulateUserDetailsResponse>(
    `${USERS_BASE}/populate-details`,
    'POST',
  );
}

export function submitBasicDetailsApi(
  body: BasicDetailsDto,
): Promise<BasicDetailsResponseDto> {
  return apiRequest<BasicDetailsResponseDto, BasicDetailsDto>(
    `${USERS_BASE}/basic-details`,
    'POST',
    body,
  );
}

export function getUserBankAccountsApi(
  userId: string,
  config?: CustomAxiosRequestConfig,
): Promise<BankAccountResponseDto[]> {
  return apiRequest<BankAccountResponseDto[]>(
    `${USERS_BASE}/${userId}/bank-accounts`,
    'GET',
    undefined,
    config,
  );
}

export function createBankAccountApi(
  userId: string,
  body: CreateBankAccountDto,
): Promise<BankAccountResponseDto> {
  return apiRequest<BankAccountResponseDto, CreateBankAccountDto>(
    `${USERS_BASE}/${userId}/bank-accounts`,
    'POST',
    body,
  );
}

export function updateBankAccountApi(
  bankAccountId: string,
  body: UpdateBankAccountDto,
): Promise<BankAccountResponseDto> {
  return apiRequest<BankAccountResponseDto, UpdateBankAccountDto>(
    `${USERS_BASE}/bank-accounts/${bankAccountId}`,
    'POST',
    body,
  );
}

export function getBankAccountVerificationStatusApi(
  bankAccountId: string,
  config?: CustomAxiosRequestConfig,
): Promise<BankVerificationStatusResponseDto> {
  return apiRequest<BankVerificationStatusResponseDto>(
    `${USERS_BASE}/bank-accounts/${bankAccountId}/verification-status`,
    'GET',
    undefined,
    config,
  );
}

export function initiateBankFetchApi(): Promise<InitiateBankFetchResponseDto> {
  return apiRequest<InitiateBankFetchResponseDto>(
    '/api/v1/bank/verification/initiate',
    'POST',
  );
}

export function getBankFetchStatusApi(
  config?: CustomAxiosRequestConfig,
): Promise<BankFetchStatusResponseDto> {
  return apiRequest<BankFetchStatusResponseDto>(
    '/api/v1/bank/verification/status',
    'GET',
    undefined,
    config,
  );
}
