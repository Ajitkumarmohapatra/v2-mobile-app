import type { Consent } from '@/api/types/consents.types';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

interface ConsentsState {
  /** Last known consent rows for the active user (mirrors GET /consents/:userId). */
  consents: Consent[] | null;
  userId: string | null;

  setConsents: (userId: string, consents: Consent[]) => void;
  clearConsents: () => void;
  resetConsentsState: () => void;
}

export const useConsentsStore = create<ConsentsState>()(
  persist(
    (set) => ({
      consents: null,
      userId: null,

      setConsents: (userId, consents) => set({ userId, consents }),

      clearConsents: () => set({ consents: null, userId: null }),

      resetConsentsState: () => set({ consents: null, userId: null }),
    }),
    {
      name: 'consents-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        consents: state.consents,
        userId: state.userId,
      }),
    },
  ),
);
