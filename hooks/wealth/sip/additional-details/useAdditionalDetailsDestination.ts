import {
  classifyAdditionalDetailFields,
  resolveAdditionalDetailsNextStep,
  resolveAdditionalDetailsStage,
  type AdditionalDetailsStep,
} from '@/lib/wealth/additional-details-flow';
import { readKycGate, type KycGateReadOptions } from '@/lib/wealth/kyc-gate';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

/**
 * Turn a details-gate answer into the step the user belongs on.
 *
 * Shared by all three additional-details screens so none of them can form its
 * own opinion about the order — a screen that still owes something is simply
 * named, and only a satisfied details gate reaches the KYC read.
 *
 * `null` means "not this caller's decision": the fields are blocked on support,
 * or a gate has not answered. Callers wait rather than pick a screen.
 */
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
      // The details gate is satisfied, so the KYC gate — and nothing this step
      // knows — decides which of the two remaining outcomes it is.
      const step = resolveAdditionalDetailsNextStep({
        missingFields,
        kycNeeded: await readKycGate(queryClient, options),
      });
      return step === 'kyc' || step === 'consent' ? step : null;
    },
    [queryClient],
  );
}
