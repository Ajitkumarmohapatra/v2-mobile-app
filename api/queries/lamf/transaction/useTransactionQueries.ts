import {
  applyLamfTransaction,
  invalidateLamfTransactions,
} from '@/api/queries/lamf/lamf-cache';
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
import {
  getTransactionByIdApi,
  getTransactionsApi,
  initDisbursementApi,
  initiateRepaymentApi,
  syncTransactionStatusApi,
} from '@/api/services/lamf/transaction.service';
import type {
  InitDisbursementDto,
  InitRepaymentDto,
  TransactionFilterDto,
} from '@/api/types/lamf/transaction.types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const TRANSACTION_QUERY_KEYS = {
  all: LAMF_QUERY_KEYS.transactions,
  lists: LAMF_QUERY_KEYS.transactionLists,
  list: LAMF_QUERY_KEYS.transactionList,
  details: LAMF_QUERY_KEYS.transactionDetails,
  detail: LAMF_QUERY_KEYS.transactionDetail,
};

// --- QUERIES ---

export function useGetTransactionsQuery(filters: TransactionFilterDto = {}) {
  return useQuery({
    queryKey: TRANSACTION_QUERY_KEYS.list(filters),
    queryFn: ({ signal }) => getTransactionsApi(filters, { signal }),
    staleTime: 1000 * 30,
  });
}

export function useGetTransactionByIdQuery(id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: LAMF_QUERY_KEYS.transactionDetail(id),
    // A detail read is also a write: the row it returns is the one every
    // filtered list is rendering under a different key.
    queryFn: async ({ signal }) =>
      applyLamfTransaction(
        queryClient,
        await getTransactionByIdApi(id, { signal }),
      ),
    enabled: !!id,
  });
}

// --- MUTATIONS ---

export function useInitDisbursementMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InitDisbursementDto) => initDisbursementApi(data),
    onSuccess: (transaction) => {
      // The response is the new transaction; its detail key can be seeded, but
      // no cached list can be patched to include a row it has never seen.
      applyLamfTransaction(queryClient, transaction);
      invalidateLamfTransactions(queryClient);
    },
  });
}

export function useInitRepaymentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InitRepaymentDto) => initiateRepaymentApi(data),
    onSuccess: () => {
      invalidateLamfTransactions(queryClient);
    },
  });
}

export function useSyncTransactionStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => syncTransactionStatusApi(id),
    // The sync *returns* the synced transaction. Invalidating both keys and
    // asking again threw that away and made the row's new status depend on a
    // second round trip.
    onSuccess: (transaction) => {
      applyLamfTransaction(queryClient, transaction);
    },
  });
}
