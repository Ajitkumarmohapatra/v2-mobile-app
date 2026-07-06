import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Persists whether the user has finished the first-launch welcome screen.
 * Survives app restarts via secure storage on native and localStorage on web.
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
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
