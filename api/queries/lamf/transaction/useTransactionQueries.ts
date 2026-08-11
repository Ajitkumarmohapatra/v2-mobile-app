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

export const TRANSACTION_QUERY_KEYS = {
  all: ['transactions'] as const,
  lists: () => [...TRANSACTION_QUERY_KEYS.all, 'list'] as const,
  list: (filters: TransactionFilterDto) =>
    [...TRANSACTION_QUERY_KEYS.lists(), filters] as const,
  details: () => [...TRANSACTION_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...TRANSACTION_QUERY_KEYS.details(), id] as const,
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
  return useQuery({
    queryKey: TRANSACTION_QUERY_KEYS.detail(id),
    queryFn: ({ signal }) => getTransactionByIdApi(id, { signal }),
    enabled: !!id,
  });
}

// --- MUTATIONS ---

export function useInitDisbursementMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InitDisbursementDto) => initDisbursementApi(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: TRANSACTION_QUERY_KEYS.lists(),
      });
    },
  });
}

export function useInitRepaymentMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: InitRepaymentDto) => initiateRepaymentApi(data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: TRANSACTION_QUERY_KEYS.lists(),
      });
    },
  });
}

export function useSyncTransactionStatusMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => syncTransactionStatusApi(id),
    onSuccess: (data, id) => {
      queryClient.invalidateQueries({
        queryKey: TRANSACTION_QUERY_KEYS.detail(id),
      });
      queryClient.invalidateQueries({
        queryKey: TRANSACTION_QUERY_KEYS.lists(),
      });
    },
  });
}
