import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  WealthTransactionDetail,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import {
  normalizeWealthTransactionDetail,
  normalizeWealthTransactionListResponse,
} from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

export function getTransactionsApi(
  config?: CustomAxiosRequestConfig,
): Promise<WealthTransactionListResponse> {
  return wealthGet<unknown>(wealthPath('/transactions'), config).then(
    normalizeWealthTransactionListResponse,
  );
}

/**
 * One transaction, by its provider id (`mfp_…` purchase / `mfr_…` redemption).
 *
 * The id is the list row's own `id`; core-server resolves which of the two
 * kinds it is and answers 404 for anything outside the caller's account.
 */
export function getTransactionDetailApi(
  transactionId: string,
  config?: CustomAxiosRequestConfig,
): Promise<WealthTransactionDetail> {
  return wealthGet<unknown>(
    wealthPath(`/transactions/${encodeURIComponent(transactionId)}`),
    config,
  ).then(normalizeWealthTransactionDetail);
}
