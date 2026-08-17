import {
  applyLamfKycStatus,
  invalidateLamfKycStatus,
} from '@/api/queries/lamf/lamf-cache';
import { LAMF_QUERY_KEYS } from '@/api/queries/lamf/lamf-query-keys';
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

/** @deprecated Read `LAMF_QUERY_KEYS` instead — one key module per domain. */
export const KYC_QUERY_KEYS = {
  status: LAMF_QUERY_KEYS.kycStatus,
};

export function useKycStatusQuery() {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: LAMF_QUERY_KEYS.kycStatus,
    queryFn: async ({ signal }) =>
      applyLamfKycStatus(queryClient, await getKycStatusApi({ signal })),
    staleTime: 1000 * 60 * 5,
  });
}

export function useInitKycMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (type?: KycTypeEnum) => initKycApi(type),
    onSuccess: () => {
      invalidateLamfKycStatus(queryClient);
    },
  });
}

export function usePhotoVerificationMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: PhotoVerificationDto) => initPhotoVerificationApi(data),
    onSuccess: () => {
      invalidateLamfKycStatus(queryClient);
    },
  });
}
