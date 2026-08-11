import type { CustomAxiosRequestConfig } from '@/api/client';
import type { WealthTransactionListResponse } from '@/api/types/wealth';
import { normalizeWealthTransactionListResponse } from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

export function getTransactionsApi(
  config?: CustomAxiosRequestConfig,
): Promise<WealthTransactionListResponse> {
  return wealthGet<unknown>(wealthPath('/transactions'), config).then(
    normalizeWealthTransactionListResponse,
  );
}
