import { migrateWelcomePersistedState } from '@/lib/signup/onboarding-bootstrap';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Install-level welcome state. Authenticated user facts belong exclusively to
 * the owner-bound onboarding bootstrap store.
 */
interface OnboardingState {
  hasCompletedWelcome: boolean;
  setWelcomeCompleted: () => void;

  _hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      hasCompletedWelcome: false,
      setWelcomeCompleted: () => set({ hasCompletedWelcome: true }),

      _hasHydrated: false,
      setHasHydrated: (v) => set({ _hasHydrated: v }),
    }),
    {
      name: 'onboarding-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        hasCompletedWelcome: state.hasCompletedWelcome,
      }),
      version: 2,
      migrate: migrateWelcomePersistedState,
      merge: (persistedState, currentState) => ({
        ...currentState,
        ...migrateWelcomePersistedState(persistedState, 2),
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
