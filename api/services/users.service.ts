import { apiRequest } from '@/api/client';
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
import {
  getPanLinkedAccountMock,
  type PanLinkedAccountResponse,
} from './users-pan-linked-account.mock';
import {
  updateUserProductInterestMock,
  type UserProductInterestResult,
} from './users-product-interest.mock';

const USERS_BASE = '/api/v1/users';

/**
 * `POST /users/:id` exists, but the backend user has no `productInterest` field
 * yet, so the value can't be persisted. Keep mocked until it's added.
 * See api/mocks/user-product-interest.post.md.
 */
const USE_MOCK_PRODUCT_INTEREST = true;

/**
 * No backend endpoint resolves which account owns a duplicate PAN.
 * See api/mocks/users-pan-linked-account.get.md.
 */
const USE_MOCK_PAN_LINKED_ACCOUNT = true;

export function getUserApi(id: string): Promise<User> {
  return apiRequest<User>(`${USERS_BASE}/${id}`, 'GET');
}

/**
 * Masked mobile of the account that already verified this PAN, for the
 * PAN-conflict popup. ⚠️ MOCKED — `POST /users/pan/verify` only says "PAN is
 * already verified for another user" with no account reference.
 */
export function getPanLinkedAccountApi(
  panNumber: string,
): Promise<PanLinkedAccountResponse> {
  if (USE_MOCK_PAN_LINKED_ACCOUNT) {
    return getPanLinkedAccountMock(panNumber);
  }
  return apiRequest<PanLinkedAccountResponse>(
    `${USERS_BASE}/pan/linked-account?panNumber=${encodeURIComponent(panNumber)}`,
    'GET',
  );
}

/**
 * Persist the signup intent as the user's `productInterest`.
 * ⚠️ MOCKED (backend field missing). The real call is `POST /users/:id`.
 */
export function updateUserProductInterestApi(
  id: string,
  productInterest: string,
): Promise<UserProductInterestResult> {
  if (USE_MOCK_PRODUCT_INTEREST) {
    return updateUserProductInterestMock(id, productInterest);
  }
  return apiRequest<UserProductInterestResult, { productInterest: string }>(
    `${USERS_BASE}/${id}`,
    'POST',
    { productInterest },
  );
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
): Promise<BankAccountResponseDto[]> {
  return apiRequest<BankAccountResponseDto[]>(
    `${USERS_BASE}/${userId}/bank-accounts`,
    'GET',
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
): Promise<BankVerificationStatusResponseDto> {
  return apiRequest<BankVerificationStatusResponseDto>(
    `${USERS_BASE}/bank-accounts/${bankAccountId}/verification-status`,
    'GET',
  );
}

export function initiateBankFetchApi(): Promise<InitiateBankFetchResponseDto> {
  return apiRequest<InitiateBankFetchResponseDto>(
    '/api/v1/bank/verification/initiate',
    'POST',
  );
}

export function getBankFetchStatusApi(): Promise<BankFetchStatusResponseDto> {
  return apiRequest<BankFetchStatusResponseDto>(
    '/api/v1/bank/verification/status',
    'GET',
  );
}
