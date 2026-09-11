import type {
  WealthTransactionItem,
  WealthTransactionListResponse,
} from '@/api/types/wealth';
import { getTransactionIdentity } from '@/lib/wealth/transaction-identity';
import type { InfiniteData } from '@tanstack/react-query';

type WealthTransactionPages = InfiniteData<WealthTransactionListResponse>;

export function loadedTransactions(
  data: WealthTransactionPages | undefined,
): WealthTransactionItem[] {
  const seen = new Set<string>();
  return (data?.pages.flatMap((page) => page.data) ?? []).filter(
    (transaction) => {
      const key = getTransactionIdentity(transaction);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    },
  );
}

export function loadedTransactionsTotal(
  data: WealthTransactionPages | undefined,
): number | null {
  return data?.pages.at(-1)?.total ?? null;
}
