import zustandStorage from '@/store/persistence';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/**
 * The in-flight ₹1 UPI bank-fetch (Decentro RPD) attempt.
 *
 * Persisted for two reasons:
 * 1. `GET /bank/verification/status` 404s ("No bank verification found") when no
 *    attempt exists, so we must only poll once one has actually been initiated.
 * 2. The UPI link can hand off to another app, backgrounding us — on return the
 *    attempt has to be resumable.
 */
export interface WealthBankFetchSession {
  transactionId: string | null;
  /** ISO date from initiate; polling stops past it. Null when not provided. */
  expiresAt: string | null;
}

const createEmptyBankFetchSession = (): WealthBankFetchSession => ({
  transactionId: null,
  expiresAt: null,
});

interface WealthBankFetchState {
  session: WealthBankFetchSession;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setBankFetchSession: (patch: Partial<WealthBankFetchSession>) => void;
  resetBankFetchSession: () => void;
}

export const useWealthBankFetchStore = create<WealthBankFetchState>()(
  persist(
    (set) => ({
      session: createEmptyBankFetchSession(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setBankFetchSession: (patch) =>
        set((state) => ({ session: { ...state.session, ...patch } })),
      resetBankFetchSession: () =>
        set({ session: createEmptyBankFetchSession() }),
    }),
    {
      name: 'wealth-bank-fetch-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** True when an attempt exists and hasn't passed its expiry. */
export function isBankFetchSessionActive(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  if (!session.transactionId) return false;
  if (!session.expiresAt) return true;
  const expiry = new Date(session.expiresAt).getTime();
  return Number.isNaN(expiry) ? true : expiry > now;
}
