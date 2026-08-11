import {
  getKycStatusApi,
  initKycApi,
  initPhotoVerificationApi,
} from '@/api/services/lamf/kyc.service';
import type {
  KycTypeEnum,
  PhotoVerificationDto,
} from '@/api/types/lamf/kyc.types';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

export const KYC_QUERY_KEYS = {
  status: ['kyc-status'] as const,
};

export function useKycStatusQuery() {
  return useQuery({
    queryKey: KYC_QUERY_KEYS.status,
    queryFn: ({ signal }) => getKycStatusApi({ signal }),
    staleTime: 1000 * 60 * 5,
  });
}

export function useInitKycMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (type?: KycTypeEnum) => initKycApi(type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KYC_QUERY_KEYS.status });
    },
  });
}

export function usePhotoVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: PhotoVerificationDto) => initPhotoVerificationApi(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KYC_QUERY_KEYS.status });
    },
  });
}
