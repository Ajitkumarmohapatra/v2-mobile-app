import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  WealthOrderTransactionsResponse,
  WealthTransactionDetail,
  WealthTransactionListParams,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import {
  normalizeWealthOrderTransactionsResponse,
  normalizeWealthTransactionDetail,
  normalizeWealthTransactionListResponse,
} from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

export function getTransactionsApi(
  params: WealthTransactionListParams,
  config?: CustomAxiosRequestConfig,
): Promise<WealthTransactionListResponse> {
  const query = new URLSearchParams({
    page: String(params.page),
    pageSize: String(params.pageSize),
  });
  if (params.month) query.set('month', params.month);
  return wealthGet<unknown>(wealthPath(`/transactions?${query}`), config).then(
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

export function getInvestmentOrderTransactionsApi(
  investmentOrderId: string,
  queryParams: { limit?: number } = {},
  config?: CustomAxiosRequestConfig,
): Promise<WealthOrderTransactionsResponse> {
  const queryString =
    queryParams.limit === undefined ? '' : `?limit=${queryParams.limit}`;

  return wealthGet<unknown>(
    wealthPath(
      `/investment-order/${encodeURIComponent(investmentOrderId)}/transactions${queryString}`,
    ),
    config,
  ).then(normalizeWealthOrderTransactionsResponse);
}
