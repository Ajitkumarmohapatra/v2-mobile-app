import { apiRequest, type CustomAxiosRequestConfig } from '@/api/client';
import type {
  InitDisbursementDto,
  InitRepaymentDto,
  RepaymentResponseDto,
  TransactionEntity,
  TransactionFilterDto,
  TransactionResponseDto,
} from '@/api/types/lamf/transaction.types';

// Matches @Controller({ path: 'lamf/transactions', version: '1' })
const TRANSACTION_BASE = '/api/v1/lamf/transactions';

export function initDisbursementApi(
  body: InitDisbursementDto,
): Promise<TransactionEntity> {
  return apiRequest<TransactionEntity, InitDisbursementDto>(
    `${TRANSACTION_BASE}/disbursement/init`,
    'POST',
    body,
  );
}

export function initiateRepaymentApi(
  body: InitRepaymentDto,
): Promise<RepaymentResponseDto> {
  return apiRequest<RepaymentResponseDto, InitRepaymentDto>(
    `${TRANSACTION_BASE}/repayment/init`,
    'POST',
    body,
  );
}

export function getTransactionsApi(
  filters?: TransactionFilterDto,
  config?: CustomAxiosRequestConfig,
): Promise<TransactionResponseDto[]> {
  // Construct query parameters if filters are provided
  const queryParams = new URLSearchParams();
  if (filters) {
    if (filters.loanId) queryParams.append('loanId', filters.loanId);
    if (filters.type) queryParams.append('type', filters.type);
    if (filters.startDate) queryParams.append('startDate', filters.startDate);
    if (filters.endDate) queryParams.append('endDate', filters.endDate);
  }

  const queryString = queryParams.toString()
    ? `?${queryParams.toString()}`
    : '';

  return apiRequest<TransactionResponseDto[]>(
    `${TRANSACTION_BASE}${queryString}`,
    'GET',
    undefined,
    config,
  );
}

export function getTransactionByIdApi(
  id: string,
  config?: CustomAxiosRequestConfig,
): Promise<TransactionEntity> {
  return apiRequest<TransactionEntity>(
    `${TRANSACTION_BASE}/${id}`,
    'GET',
    undefined,
    config,
  );
}

export function syncTransactionStatusApi(
  id: string,
): Promise<TransactionEntity> {
  return apiRequest<TransactionEntity>(
    `${TRANSACTION_BASE}/${id}/status`,
    'GET',
  );
}
