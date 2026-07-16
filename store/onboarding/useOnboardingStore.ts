import type { SignupProductInterest } from '@/lib/signup/intent';
import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * Persists first-launch onboarding choices: whether the welcome screen is done,
 * and the user's product interest (`invest` vs `lamf`). Both survive restarts via
 * secure storage on native / localStorage on web.
 */
interface OnboardingState {
  hasCompletedWelcome: boolean;
  setWelcomeCompleted: () => void;

  productInterest: SignupProductInterest | null;
  setProductInterest: (productInterest: SignupProductInterest) => void;
  clearProductInterest: () => void;

  _hasHydrated: boolean;
  setHasHydrated: (v: boolean) => void;
}

export const useOnboardingStore = create<OnboardingState>()(
  persist(
    (set) => ({
      hasCompletedWelcome: false,
      setWelcomeCompleted: () => set({ hasCompletedWelcome: true }),

      productInterest: null,
      setProductInterest: (productInterest) => set({ productInterest }),
      clearProductInterest: () => set({ productInterest: null }),

      _hasHydrated: false,
      setHasHydrated: (v) => set({ _hasHydrated: v }),
    }),
    {
      name: 'onboarding-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        hasCompletedWelcome: state.hasCompletedWelcome,
        productInterest: state.productInterest,
      }),
      version: 1,
      migrate: (persistedState, version) => {
        if (version !== 0 || !persistedState) return persistedState;

        const legacy = persistedState as {
          intent?: 'save' | 'borrow' | null;
          hasSelectedIntent?: boolean;
          [key: string]: unknown;
        };
        const { intent, hasSelectedIntent, ...current } = legacy;
        return {
          ...current,
          productInterest:
            hasSelectedIntent && intent
              ? intent === 'borrow'
                ? 'lamf'
                : 'invest'
              : null,
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);
