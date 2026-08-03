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

  /**
   * Whether this user still owes us the intent → amount portion of onboarding,
   * as first decided from their lead. Persisted because the requirement has to
   * outlive the route that carried it: an app restart lands on the launch route
   * with no query parameters, and re-deriving it from the lead would say "no"
   * the moment intent is saved — skipping the amount screen.
   *
   * Null means "not decided yet".
   */
  productInterestNeeded: boolean | null;
  setProductInterestNeeded: (needed: boolean) => void;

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
      // Clears the whole product-interest answer, requirement included, so the
      // next user on this device is decided from their own lead.
      clearProductInterest: () =>
        set({ productInterest: null, productInterestNeeded: null }),

      productInterestNeeded: null,
      setProductInterestNeeded: (needed) =>
        set({ productInterestNeeded: needed }),

      _hasHydrated: false,
      setHasHydrated: (v) => set({ _hasHydrated: v }),
    }),
    {
      name: 'onboarding-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        hasCompletedWelcome: state.hasCompletedWelcome,
        productInterest: state.productInterest,
        productInterestNeeded: state.productInterestNeeded,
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
