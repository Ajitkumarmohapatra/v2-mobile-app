import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export interface WealthConsentPaymentSnapshot {
  investmentOrderId: string | null;
  checkoutUrl: string | null;
  upiUrl: string | null;
  status: string | null;
  awaitingCompletion: boolean;
  launchedAt: number | null;
  hasLaunchedApp: boolean;
}

const createEmptyConsentPayment = (): WealthConsentPaymentSnapshot => ({
  investmentOrderId: null,
  checkoutUrl: null,
  upiUrl: null,
  status: null,
  awaitingCompletion: false,
  launchedAt: null,
  hasLaunchedApp: false,
});

interface WealthConsentPaymentState {
  session: WealthConsentPaymentSnapshot;
  setConsentPaymentSession: (
    patch: Partial<WealthConsentPaymentSnapshot>,
  ) => void;
  resetConsentPaymentSession: () => void;
}

function hasSessionChanged(
  current: WealthConsentPaymentSnapshot,
  patch: Partial<WealthConsentPaymentSnapshot>,
): boolean {
  return Object.entries(patch).some(([key, value]) => {
    const sessionKey = key as keyof WealthConsentPaymentSnapshot;
    return current[sessionKey] !== value;
  });
}

export const useWealthConsentPaymentStore = create<WealthConsentPaymentState>()(
  persist(
    (set) => ({
      session: createEmptyConsentPayment(),

      setConsentPaymentSession: (patch) =>
        set((state) => {
          if (!hasSessionChanged(state.session, patch)) {
            return state;
          }

          return {
            session: { ...state.session, ...patch },
          };
        }),
      resetConsentPaymentSession: () =>
        set({ session: createEmptyConsentPayment() }),
    }),
    {
      name: 'wealth-consent-payment-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
    },
  ),
);
