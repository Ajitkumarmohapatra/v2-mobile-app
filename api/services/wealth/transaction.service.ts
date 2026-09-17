import type { CustomAxiosRequestConfig } from '@/api/client';
import type {
  WealthTransactionDetail,
  WealthTransactionListParams,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import { getGrowFixture, growFixtureResponse } from './grow-dashboard.fixture';
import {
  normalizeWealthTransactionDetail,
  normalizeWealthTransactionListResponse,
} from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

export function getTransactionsApi(
  params: WealthTransactionListParams,
  config?: CustomAxiosRequestConfig,
): Promise<WealthTransactionListResponse> {
  const fixture = getGrowFixture();
  if (fixture) {
    return growFixtureResponse(
      {
        data: fixture.transactions,
        total: fixture.transactions.length,
        meta: {
          page: 1,
          pageSize: params.pageSize,
          totalPages: 1,
          hasMore: false,
        },
      },
      config?.signal,
    ).then(normalizeWealthTransactionListResponse);
  }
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
