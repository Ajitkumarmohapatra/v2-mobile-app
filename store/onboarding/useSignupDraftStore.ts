import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface SignupPanDraft {
  pan: string;
  fullName: string;
  dob: string | null;
  gender: string;
}

const SIGNUP_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface SignupDraftState {
  panDetails: SignupPanDraft | null;
  panDetailsCreatedAt: number | null;
  _hasHydrated: boolean;
  setHasHydrated: (state: boolean) => void;
  setPanDetailsDraft: (draft: SignupPanDraft) => void;
  clearPanDetailsDraft: () => void;
  resetSignupDraft: () => void;
}

export const useSignupDraftStore = create<SignupDraftState>()(
  persist(
    (set) => ({
      panDetails: null,
      panDetailsCreatedAt: null,
      _hasHydrated: false,
      setHasHydrated: (state) => set({ _hasHydrated: state }),
      setPanDetailsDraft: (draft) =>
        set({ panDetails: draft, panDetailsCreatedAt: Date.now() }),
      clearPanDetailsDraft: () =>
        set({ panDetails: null, panDetailsCreatedAt: null }),
      resetSignupDraft: () =>
        set({
          panDetails: null,
          panDetailsCreatedAt: null,
        }),
    }),
    {
      name: 'signup-draft',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        panDetails: state.panDetails,
        panDetailsCreatedAt: state.panDetailsCreatedAt,
      }),
      onRehydrateStorage: () => (state) => {
        if (
          state?.panDetails &&
          (!state.panDetailsCreatedAt ||
            Date.now() - state.panDetailsCreatedAt > SIGNUP_DRAFT_TTL_MS)
        ) {
          state.clearPanDetailsDraft();
        }
        state?.setHasHydrated(true);
      },
    },
  ),
);
