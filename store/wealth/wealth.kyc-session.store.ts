import type { WealthKycNextStep } from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthKycSessionSnapshot {
  nextStep: WealthKycNextStep | null;
  completedSteps: WealthKycNextStep[] | null;
  redirectUrl: string | null;
  awaitingExternalReturn: boolean;
  /**
   * The in-app browser reached core-server's return URL, so the whole provider
   * journey — DigiLocker *and* e-sign — is behind us.
   *
   * Distinct from `awaitingExternalReturn`, which only says an outcome is
   * unreconciled. The two differ exactly where it matters: core-server's e-sign
   * callback marks the KYC submitted, but the very next `fetchKycStatus`
   * re-reads the provider and can write `esign_required` back over it for a few
   * seconds. Without this flag that reads as "e-sign still to do", and the user
   * is sent to re-sign something they already signed.
   */
  journeyCompleted: boolean;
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
  journeyCompleted: false,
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
