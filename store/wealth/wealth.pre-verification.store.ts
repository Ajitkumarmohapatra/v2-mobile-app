import type { WealthPreVerificationResponse } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface WealthPreVerificationState {
  result: WealthPreVerificationResponse | null;

  setPreVerificationResult: (
    result: WealthPreVerificationResponse | null,
  ) => void;
  clearPreVerification: () => void;
}

export const useWealthPreVerificationStore =
  create<WealthPreVerificationState>()(
    persist(
      (set) => ({
        result: null,

        setPreVerificationResult: (result) => set({ result }),
        clearPreVerification: () => set({ result: null }),
      }),
      {
        name: 'wealth-pre-verification-storage-key',
        storage: createJSONStorage(() => zustandStorage),
        partialize: (state) => ({ result: state.result }),
      },
    ),
  );
