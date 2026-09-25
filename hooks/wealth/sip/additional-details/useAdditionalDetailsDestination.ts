import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsNextStep,
  resolveAdditionalDetailsStage,
  type AdditionalDetailsStep,
} from '@/lib/wealth/additional-details-flow';
import { readKycGate, type KycGateReadOptions } from '@/lib/wealth/kyc-gate';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

export function useAdditionalDetailsDestination() {
  const queryClient = useQueryClient();

  return useCallback(
    async (
      missingFields: readonly string[],
      options?: KycGateReadOptions,
    ): Promise<AdditionalDetailsStep | null> => {
      const stage = resolveAdditionalDetailsStage(
        classifyAdditionalDetailFields(missingFields),
      );
      if (stage === 'blocked') return null;
      if (stage !== 'kyc') return stage;

      const step = resolveAdditionalDetailsNextStep({
        missingFields,
        kycNeeded: await readKycGate(queryClient, options),
      });
      return step === 'kyc' || step === 'consent' ? step : null;
    },
    [queryClient],
  );
}
