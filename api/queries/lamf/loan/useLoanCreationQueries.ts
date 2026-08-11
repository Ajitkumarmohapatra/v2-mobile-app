import {
  createLoanApi,
  getAgreementDetailApi,
  getLoanDetailsApi,
  getMandateDetailApi,
  getRequiredAdditionalDataApi,
  initAgreementApi,
  initMandateApi,
  saveAdditionalDataApi,
  selectAmountApi,
  submitLoanApi,
  verifyBankAccountApi,
} from '@/api/services/lamf/loan-creation.service';
import type {
  SaveAdditionalDataRequestDto,
  SelectAmountDto,
  VerifyBankAccountRequestDto,
} from '@/api/types/lamf/loan-creation.types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const LOAN_QUERY_KEYS = {
  details: ['loan-details'] as const,
  additionalData: ['loan-additional-data'] as const,
  agreement: ['loan-agreement'] as const,
  mandate: ['loan-mandate'] as const,
};

// --- QUERIES ---

export function useGetLoanDetailsQuery() {
  return useQuery({
    queryKey: LOAN_QUERY_KEYS.details,
    queryFn: ({ signal }) => getLoanDetailsApi({ signal }),
  });
}

export function useGetRequiredAdditionalDataQuery() {
  return useQuery({
    queryKey: LOAN_QUERY_KEYS.additionalData,
    queryFn: ({ signal }) => getRequiredAdditionalDataApi({ signal }),
  });
}

export function useGetAgreementDetailQuery() {
  return useQuery({
    queryKey: LOAN_QUERY_KEYS.agreement,
    queryFn: ({ signal }) => getAgreementDetailApi({ signal }),
  });
}

export function useGetMandateDetailQuery() {
  return useQuery({
    queryKey: LOAN_QUERY_KEYS.mandate,
    queryFn: ({ signal }) => getMandateDetailApi({ signal }),
  });
}

// --- MUTATIONS ---

export function useSelectAmountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SelectAmountDto) => selectAmountApi(data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.details }),
  });
}

export function useVerifyBankAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: VerifyBankAccountRequestDto) =>
      verifyBankAccountApi(data),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.details }),
  });
}

export function useSaveAdditionalDataMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SaveAdditionalDataRequestDto) =>
      saveAdditionalDataApi(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.details });
      queryClient.invalidateQueries({
        queryKey: LOAN_QUERY_KEYS.additionalData,
      });
    },
  });
}

export function useCreateLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createLoanApi(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.details }),
  });
}

export function useSubmitLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => submitLoanApi(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.details }),
  });
}

export function useInitAgreementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => initAgreementApi(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.agreement }),
  });
}

export function useInitMandateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => initMandateApi(),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: LOAN_QUERY_KEYS.mandate }),
  });
}
