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
 *
 * Nothing survives a settled attempt: core-server returns the saved
 * `bankAccountId` on the status read, and the select screen owns verification
 * from there.
 */
export interface WealthBankFetchSession {
  ownerUserId: string | null;
  ownerGeneration: number | null;
  transactionId: string | null;
  /** ISO date from initiate; polling stops past it. Null when not provided. */
  expiresAt: string | null;
  /**
   * Epoch ms the attempt was initiated at, set by the client.
   *
   * The server's `expiresAt` is optional, so this is what bounds an attempt it
   * omits — without a floor of our own, an abandoned attempt stays "active"
   * forever and every bank screen keeps polling it for the rest of the install.
   */
  startedAt: number | null;
  /**
   * The UPI verification link from initiate.
   *
   * Persisted so a still-pending attempt can be resumed by reopening the same
   * link. `initiate` both fetches and verifies, so calling it again while an
   * attempt is live would open a second ₹1 request against the user's account.
   */
  verificationLink: string | null;
  /** Returning changes the fallback screen, not the attempt deadline. */
  returnedAt: number | null;
}

const createEmptyBankFetchSession = (): WealthBankFetchSession => ({
  ownerUserId: null,
  ownerGeneration: null,
  transactionId: null,
  expiresAt: null,
  startedAt: null,
  verificationLink: null,
  returnedAt: null,
});

/** Hard ceiling from initiation, even when the provider link lives longer. */
export const BANK_FETCH_MAX_SESSION_MS = 4 * 60 * 1000;

interface WealthBankFetchState {
  session: WealthBankFetchSession;
  _hasHydrated: boolean;

  setHasHydrated: (value: boolean) => void;
  setBankFetchSession: (patch: Partial<WealthBankFetchSession>) => void;
  resetBankFetchSession: () => void;
  /**
   * Take over the attempt the server is actually reporting on.
   *
   * `GET bank/verification/status` answers with the newest attempt for the
   * user, so a transaction id we do not recognise can only mean our own session
   * is stale — a later `initiate` landed and this one was superseded. The link
   * is dropped with it: it belongs to the attempt we just stopped following.
   */
  adoptBankFetchTransaction: (transactionId: string) => void;
  /** The user is back from the UPI hand-off with no verdict yet. */
  markBankFetchReturned: () => void;
  /** Reopening the same link restores the first fallback without extending the deadline. */
  clearBankFetchReturn: () => void;
}

/** Bumped when persisted state dropped `lastCompletion` / `baselineBankAccountIds`. */
const STORE_VERSION = 1;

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
      adoptBankFetchTransaction: (transactionId) =>
        set((state) => {
          const id = transactionId.trim();
          if (!id || state.session.transactionId === id) return {};
          return {
            session: {
              ...state.session,
              transactionId: id,
              verificationLink: null,
              startedAt: state.session.startedAt ?? Date.now(),
            },
          };
        }),
      markBankFetchReturned: () =>
        set((state) =>
          state.session.transactionId && state.session.returnedAt == null
            ? { session: { ...state.session, returnedAt: Date.now() } }
            : {},
        ),
      clearBankFetchReturn: () =>
        set((state) => ({ session: { ...state.session, returnedAt: null } })),
    }),
    {
      name: 'wealth-bank-fetch-storage-key',
      version: STORE_VERSION,
      storage: createJSONStorage(() => zustandStorage),
      partialize: (state) => ({ session: state.session }),
      // Older installs persisted a completion record and a baseline of row ids
      // for reconciliation that no longer exists; keep only the live attempt.
      migrate: (persisted) => {
        const legacy = (persisted ?? {}) as {
          session?: Partial<WealthBankFetchSession> & {
            baselineBankAccountIds?: unknown;
          };
        };
        const { baselineBankAccountIds: _dropped, ...session } =
          legacy.session ?? {};
        return { session: { ...createEmptyBankFetchSession(), ...session } };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    },
  ),
);

/** Reuse the live request even after returning from UPI. */
export function canReopenBankFetchLink(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  return (
    Boolean(session.verificationLink) && isBankFetchSessionActive(session, now)
  );
}

/** The provider may shorten the four-minute window, but cannot extend it. */
export function isBankFetchSessionActive(
  session: WealthBankFetchSession,
  now: number = Date.now(),
): boolean {
  if (!session.transactionId || session.startedAt == null) return false;
  if (now - session.startedAt >= BANK_FETCH_MAX_SESSION_MS) return false;
  const expiry = Date.parse(session.expiresAt ?? '');
  return !Number.isFinite(expiry) || now < expiry;
}
