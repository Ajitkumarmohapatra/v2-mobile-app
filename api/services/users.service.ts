import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  BankAccountResponseDto,
  BankFetchStatusResponseDto,
  BankVerificationStatusResponseDto,
  BasicDetailsDto,
  BasicDetailsResponseDto,
  CreateBankAccountDto,
  InitiateBankFetchResponseDto,
  PanFromMobileResponseDto,
  UpdateBankAccountDto,
  UpdateUserDto,
  User,
} from '@/api/types/user.types';

const USERS_BASE = '/api/v1/users';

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

export interface VerifyPanResponse {
  success: boolean;
  error?: string;
}

export interface VerifyPanPayload {
  panNumber?: string;
}

export function verifyPanApi(
  payload: VerifyPanPayload = {},
): Promise<VerifyPanResponse> {
  return apiRequest<VerifyPanResponse, VerifyPanPayload>(
    `${USERS_BASE}/pan/verify`,
    'POST',
    payload,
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

export function getPanFromMobileApi(
  mobile: string,
): Promise<PanFromMobileResponseDto> {
  return apiRequest<PanFromMobileResponseDto>(
    `${USERS_BASE}/pan/request?mobile=${mobile}`,
    'GET',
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
