import type {
  WealthKycErrorCode,
  WealthKycNextStep,
  WealthKycSnapshot,
} from '@/api/types/wealth';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthKycSessionSnapshot {
  nextStep: WealthKycNextStep | null;
  completedSteps: WealthKycNextStep[] | null;
  redirectUrl: string | null;
  awaitingExternalReturn: boolean;

  journeyCompleted: boolean;
  alreadyDone: boolean;
  kycVerified: boolean;
  reasonCode: string | null;
  dismissedByUser: boolean;
  missingFields: string[];
  errorCode: WealthKycErrorCode | null;

  message: string;

  signatureJustUploaded: boolean;
  returnTo: string | null;
}

const createEmptyKycSession = (): WealthKycSessionSnapshot => ({
  nextStep: null,
  completedSteps: null,
  redirectUrl: null,
  awaitingExternalReturn: false,
  journeyCompleted: false,
  alreadyDone: false,
  kycVerified: false,
  reasonCode: null,
  dismissedByUser: false,
  missingFields: [],
  errorCode: null,
  message: '',
  signatureJustUploaded: false,
  returnTo: null,
});

export function kycSessionSnapshot(
  session: WealthKycSessionSnapshot,
): WealthKycSnapshot {
  return {
    alreadyDone: session.alreadyDone,
    kycVerified: session.kycVerified,
    reasonCode: session.reasonCode,
    nextStep: session.nextStep ?? 'NONE',
    completedSteps: session.completedSteps,
    redirectUrl: session.redirectUrl,
    missingFields: session.missingFields,
    errorCode: session.errorCode,
    message: session.message,
  };
}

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

      version: 3,
      migrate: () => ({ session: createEmptyKycSession() }),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
