import type { WealthKycNextStep } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthKycSessionSnapshot {
  nextStep: WealthKycNextStep | null;
  completedSteps: WealthKycNextStep[] | null;
  redirectUrl: string | null;
  awaitingExternalReturn: boolean;
  alreadyDone: boolean;
  missingFields: string[];
  errorCode: string | null;
  lastStatus: string | null;
  returnTo: string | null;
}

const createEmptyKycSession = (): WealthKycSessionSnapshot => ({
  nextStep: null,
  completedSteps: null,
  redirectUrl: null,
  awaitingExternalReturn: false,
  alreadyDone: false,
  missingFields: [],
  errorCode: null,
  lastStatus: null,
  returnTo: null,
});

interface WealthKycSessionState {
  session: WealthKycSessionSnapshot;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setKycSession: (patch: Partial<WealthKycSessionSnapshot>) => void;
  resetKycSession: () => void;
}

export const useWealthKycSessionStore = create<WealthKycSessionState>()(
  persist(
    (set) => ({
      session: createEmptyKycSession(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setKycSession: (patch) =>
        set((state) => ({
          session: { ...state.session, ...patch },
        })),
      resetKycSession: () => set({ session: createEmptyKycSession() }),
    }),
    {
      name: 'wealth-kyc-session-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
