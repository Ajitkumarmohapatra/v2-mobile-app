import {
  invalidateLoanState,
  invalidateLoanStep,
} from '@/api/queries/lamf/lamf-cache';
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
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

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const LOAN_QUERY_KEYS = {
  details: LAMF_QUERY_KEYS.loanDetails,
  additionalData: LAMF_QUERY_KEYS.loanAdditionalData,
  agreement: LAMF_QUERY_KEYS.loanAgreement,
  mandate: LAMF_QUERY_KEYS.loanMandate,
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
    onSuccess: () => {
      invalidateLoanState(queryClient);
    },
  });
}

export function useVerifyBankAccountMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: VerifyBankAccountRequestDto) =>
      verifyBankAccountApi(data),
    onSuccess: () => {
      invalidateLoanState(queryClient);
    },
  });
}

export function useSaveAdditionalDataMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SaveAdditionalDataRequestDto) =>
      saveAdditionalDataApi(data),
    onSuccess: () => {
      invalidateLoanState(queryClient, { includeAdditionalData: true });
    },
  });
}

export function useCreateLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => createLoanApi(),
    onSuccess: () => {
      invalidateLoanState(queryClient);
    },
  });
}

export function useSubmitLoanMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => submitLoanApi(),
    onSuccess: () => {
      invalidateLoanState(queryClient);
    },
  });
}

export function useInitAgreementMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => initAgreementApi(),
    onSuccess: () => {
      invalidateLoanStep(queryClient, 'agreement');
    },
  });
}

export function useInitMandateMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => initMandateApi(),
    onSuccess: () => {
      invalidateLoanStep(queryClient, 'mandate');
    },
  });
}
