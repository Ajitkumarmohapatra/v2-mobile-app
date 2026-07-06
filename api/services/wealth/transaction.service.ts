import type { WealthTransactionListResponse } from '@/api/types/wealth';

import { normalizeWealthTransactionListResponse } from './normalizers';
import { wealthGet, wealthPath } from './wealth-http';

export function getTransactionsApi(): Promise<WealthTransactionListResponse> {
  return wealthGet<unknown>(wealthPath('/transactions')).then(
    normalizeWealthTransactionListResponse,
  );
}
