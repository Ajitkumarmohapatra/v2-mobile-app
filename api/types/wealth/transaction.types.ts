import type { PaginatedResponse } from './shared.types';

export interface WealthTransactionItem {
  id: string;
  amount: number;
  type: 'sip' | 'withdrawal' | string;
  date: string;
  status:
    | 'successful'
    | 'payment_received'
    | 'invested'
    | 'submitted'
    | 'processing'
    | 'failed'
    | string;
  description?: string | null;
  fundName?: string | null;
  schemeName?: string | null;
  isin?: string | null;
  folioNumber?: string | null;
  nav?: number | null;
  units?: number | null;
  investmentOrderId?: string | null;
}

export interface WealthTransactionListResponse extends PaginatedResponse<WealthTransactionItem> {
  page?: number;
  pageSize?: number;
}
