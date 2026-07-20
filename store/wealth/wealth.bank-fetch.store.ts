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
  /**
   * The UPI verification link from initiate.
   *
   * Persisted so a still-pending attempt can be resumed by reopening the same
   * link. `initiate` both fetches and verifies, so calling it again while an
   * attempt is live would open a second ₹1 request against the user's account.
   */
  verificationLink: string | null;
}

const createEmptyBankFetchSession = (): WealthBankFetchSession => ({
  transactionId: null,
  expiresAt: null,
  verificationLink: null,
});

/**
 * The attempt that just finished, kept after the session is cleared.
 *
 * The bank row is created asynchronously by the RPD_SUCCEEDED listener, so the
 * account list can still be empty when the user reaches the select screen.
 * That screen needs to know an attempt just completed — otherwise it cannot
 * poll (the status endpoint 404s with no attempt) and wrongly reports "no
 * linked bank account" seconds after a successful verification.
 */
export interface WealthBankFetchCompletion {
  transactionId: string | null;
  /** Epoch ms when the attempt finished. */
  completedAt: number | null;
}

/** How long a completed attempt stays worth polling for. */
export const BANK_FETCH_COMPLETION_TTL_MS = 2 * 60 * 1000;

const createEmptyCompletion = (): WealthBankFetchCompletion => ({
  transactionId: null,
  completedAt: null,
});

interface WealthBankFetchState {
  session: WealthBankFetchSession;
  lastCompletion: WealthBankFetchCompletion;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setBankFetchSession: (patch: Partial<WealthBankFetchSession>) => void;
  resetBankFetchSession: () => void;
  /** Record a finished attempt so the select screen can wait for its row. */
  markBankFetchCompleted: (transactionId: string | null) => void;
  clearBankFetchCompletion: () => void;
}

export const useWealthBankFetchStore = create<WealthBankFetchState>()(
  persist(
    (set) => ({
      session: createEmptyBankFetchSession(),
      lastCompletion: createEmptyCompletion(),
      _hasHydrated: false,

      setHasHydrated: (value) => set({ _hasHydrated: value }),
      setBankFetchSession: (patch) =>
        set((state) => ({ session: { ...state.session, ...patch } })),
      resetBankFetchSession: () =>
        set({ session: createEmptyBankFetchSession() }),
      markBankFetchCompleted: (transactionId) =>
        set({ lastCompletion: { transactionId, completedAt: Date.now() } }),
      clearBankFetchCompletion: () =>
        set({ lastCompletion: createEmptyCompletion() }),
    }),
    {
      name: 'wealth-bank-fetch-storage-key',
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({
        session: state.session,
        lastCompletion: state.lastCompletion,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** True when an attempt finished recently enough to still be waiting on. */
export function isBankFetchCompletionFresh(
  completion: WealthBankFetchCompletion,
  now: number = Date.now(),
): boolean {
  if (!completion.completedAt) return false;
  return now - completion.completedAt < BANK_FETCH_COMPLETION_TTL_MS;
}

/**
 * True when a live attempt can be resumed by reopening its link, rather than
 * starting a new one. `initiate` fetches *and* verifies, so re-calling it while
 * an attempt is pending opens a second ₹1 request against the user's account.
 */
export function canResumeBankFetch(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  return (
    Boolean(session.verificationLink) && isBankFetchSessionActive(session, now)
  );
}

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
