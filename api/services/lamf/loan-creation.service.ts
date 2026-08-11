import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  AgreementInitResponseDto,
  GetRequiredAdditionalDataResponseDto,
  LoanAgreementEntity,
  LoanEntity,
  LoanMandateEntity,
  MandateInitResponseDto,
  SaveAdditionalDataRequestDto,
  SelectAmountDto,
  StatusSuccessResponseDto,
  SuccessResponseDto,
  VerifyBankAccountRequestDto,
} from '@/api/types/lamf/loan-creation.types';

const LOAN_BASE = '/api/lamf/loan';

export function selectAmountApi(
  body: SelectAmountDto,
): Promise<SuccessResponseDto> {
  return apiRequest<SuccessResponseDto, SelectAmountDto>(
    `${LOAN_BASE}/select-amount`,
    'POST',
    body,
  );
}

export function verifyBankAccountApi(
  body: VerifyBankAccountRequestDto,
): Promise<SuccessResponseDto> {
  return apiRequest<SuccessResponseDto, VerifyBankAccountRequestDto>(
    `${LOAN_BASE}/verify/bank-account`,
    'POST',
    body,
  );
}

export function getRequiredAdditionalDataApi(
  config?: CustomAxiosRequestConfig,
): Promise<GetRequiredAdditionalDataResponseDto> {
  return apiRequest<GetRequiredAdditionalDataResponseDto>(
    `${LOAN_BASE}/required/additional-data`,
    'GET',
    undefined,
    config,
  );
}

export function saveAdditionalDataApi(
  body: SaveAdditionalDataRequestDto,
): Promise<SuccessResponseDto> {
  return apiRequest<SuccessResponseDto, SaveAdditionalDataRequestDto>(
    `${LOAN_BASE}/save/additional-data`,
    'POST',
    body,
  );
}

export function createLoanApi(): Promise<StatusSuccessResponseDto> {
  return apiRequest<StatusSuccessResponseDto>(`${LOAN_BASE}/create`, 'POST');
}

export function getLoanDetailsApi(
  config?: CustomAxiosRequestConfig,
): Promise<LoanEntity | null> {
  return apiRequest<LoanEntity | null>(
    `${LOAN_BASE}/details`,
    'GET',
    undefined,
    config,
  );
}

export function submitLoanApi(): Promise<StatusSuccessResponseDto> {
  return apiRequest<StatusSuccessResponseDto>(`${LOAN_BASE}/submit`, 'POST');
}

export function initAgreementApi(): Promise<AgreementInitResponseDto> {
  return apiRequest<AgreementInitResponseDto>(
    `${LOAN_BASE}/agreement/init`,
    'POST',
  );
}

export function getAgreementDetailApi(
  config?: CustomAxiosRequestConfig,
): Promise<LoanAgreementEntity | null> {
  return apiRequest<LoanAgreementEntity | null>(
    `${LOAN_BASE}/agreement/detail`,
    'GET',
    undefined,
    config,
  );
}

export function initMandateApi(): Promise<MandateInitResponseDto> {
  return apiRequest<MandateInitResponseDto>(
    `${LOAN_BASE}/mandate/init`,
    'POST',
  );
}

export function getMandateDetailApi(
  config?: CustomAxiosRequestConfig,
): Promise<LoanMandateEntity | null> {
  return apiRequest<LoanMandateEntity | null>(
    `${LOAN_BASE}/mandate/detail`,
    'GET',
    undefined,
    config,
  );
}
