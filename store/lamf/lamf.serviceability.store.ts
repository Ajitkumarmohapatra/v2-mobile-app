import type {
  ServiceabilityResponseDto,
  SupportedLender,
} from '@/api/types/lamf/serviceability.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface ServiceabilityState {
  selectedLender: SupportedLender | null;
  serviceabilityResult: ServiceabilityResponseDto | null;

  setSelectedLender: (lender: SupportedLender | null) => void;
  setServiceabilityResult: (result: ServiceabilityResponseDto | null) => void;
  resetServiceabilityState: () => void;
}

export const useServiceabilityStore = create<ServiceabilityState>()(
  persist(
    (set) => ({
      selectedLender: null,
      serviceabilityResult: null,

      setSelectedLender: (lender) => set({ selectedLender: lender }),
      setServiceabilityResult: (result) =>
        set({ serviceabilityResult: result }),
      resetServiceabilityState: () =>
        set({ selectedLender: null, serviceabilityResult: null }),
    }),
    {
      name: 'lamf-serviceability-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        selectedLender: state.selectedLender,
        serviceabilityResult: state.serviceabilityResult,
      }),
    },
  ),
);
